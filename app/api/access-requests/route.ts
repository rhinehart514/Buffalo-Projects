import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { checkRateLimit, ipIdentifier } from "@/lib/rateLimit";
import { adminDb } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

/**
 * POST /api/access-requests
 *
 * Captures employer/university request-access leads from /employer
 * and /university landings into the `accessRequests` Firestore
 * collection. Writes go through admin SDK so client rules deny direct
 * writes — the only ingress is this validated, rate-limited handler.
 *
 * Body: { type | kind, orgName | org, contactName | contact, email, useCase }
 */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_USE_CASE = 1000;
const MAX_FIELD = 200;

type AccessType = "employer" | "university";

function isAccessType(v: unknown): v is AccessType {
  return v === "employer" || v === "university";
}

function clientIp(request: Request): string {
  const fwd = request.headers.get("x-forwarded-for");
  if (fwd) {
    const first = fwd.split(",")[0]?.trim();
    if (first) {
      return first;
    }
  }
  return (
    request.headers.get("x-real-ip") ??
    request.headers.get("cf-connecting-ip") ??
    request.headers.get("x-client-ip") ??
    "unknown"
  );
}

export async function POST(request: Request) {
  // Rate limit by IP — public unauthenticated endpoint. Reuses the
  // shared "vouch-public" class (5/hour/IP) since this is also a
  // low-volume lead-capture endpoint exposed to the open internet.
  const identifier = ipIdentifier(request);
  const rl = await checkRateLimit("api.vouch-public", identifier);
  if (!rl.allowed) {
    return NextResponse.json(
      {
        ok: false,
        error: "Too many requests",
        code: "RATE_LIMITED",
        retryAfter: rl.retryAfterSeconds,
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(rl.retryAfterSeconds),
          "X-RateLimit-Limit": String(rl.limit),
          "X-RateLimit-Remaining": String(rl.remaining),
          "X-RateLimit-Reset": String(Math.ceil(rl.resetEpochMs / 1000)),
        },
      },
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON body", code: "BAD_JSON" },
      { status: 400 },
    );
  }

  // Accept both `type`/`kind` and `orgName`/`org`, `contactName`/`contact`
  // — the existing client forms POST the short variants.
  const rawType = body["type"] ?? body["kind"];
  const rawOrg = body["orgName"] ?? body["org"];
  const rawContact = body["contactName"] ?? body["contact"];
  const rawEmail = body["email"];
  const rawUseCase = body["useCase"];

  if (!isAccessType(rawType)) {
    return NextResponse.json(
      {
        ok: false,
        error: "type must be 'employer' or 'university'",
        code: "INVALID_TYPE",
      },
      { status: 400 },
    );
  }

  function strField(v: unknown, name: string, max = MAX_FIELD) {
    if (typeof v !== "string") {
      return { error: `${name} is required` as const };
    }
    const trimmed = v.trim();
    if (trimmed.length === 0) {
      return { error: `${name} is required` as const };
    }
    if (trimmed.length > max) {
      return { error: `${name} must be under ${max} characters` as const };
    }
    return { value: trimmed };
  }

  const orgName = strField(rawOrg, "orgName");
  if ("error" in orgName) {
    return NextResponse.json(
      { ok: false, error: orgName.error, code: "INVALID_FIELD" },
      { status: 400 },
    );
  }
  const contactName = strField(rawContact, "contactName");
  if ("error" in contactName) {
    return NextResponse.json(
      { ok: false, error: contactName.error, code: "INVALID_FIELD" },
      { status: 400 },
    );
  }
  const email = strField(rawEmail, "email");
  if ("error" in email) {
    return NextResponse.json(
      { ok: false, error: email.error, code: "INVALID_FIELD" },
      { status: 400 },
    );
  }
  if (!EMAIL_RE.test(email.value)) {
    return NextResponse.json(
      { ok: false, error: "email is not valid", code: "INVALID_EMAIL" },
      { status: 400 },
    );
  }
  const useCase = strField(rawUseCase, "useCase", MAX_USE_CASE);
  if ("error" in useCase) {
    return NextResponse.json(
      { ok: false, error: useCase.error, code: "INVALID_FIELD" },
      { status: 400 },
    );
  }

  try {
    const userAgent = request.headers.get("user-agent")?.slice(0, 500) ?? "";
    const ip = clientIp(request).slice(0, 100);

    await adminDb.collection("accessRequests").add({
      type: rawType,
      orgName: orgName.value,
      contactName: contactName.value,
      email: email.value.toLowerCase(),
      useCase: useCase.value,
      status: "new",
      userAgent,
      ip,
      createdAt: FieldValue.serverTimestamp(),
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    logger.error("Failed to write access request:", err);
    return NextResponse.json(
      { ok: false, error: "Could not save request", code: "WRITE_FAILED" },
      { status: 500 },
    );
  }
}
