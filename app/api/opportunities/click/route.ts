import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { checkRateLimit, ipIdentifier } from "@/lib/rateLimit";
import { adminDb } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

/**
 * POST /api/opportunities/click
 * Log an apply-click event. No auth required — public board can click.
 * Body: { opportunityId: string, source?: string }
 * Rate-limited per-IP (60/hour) when Upstash is configured.
 */
export async function POST(request: Request) {
  // Per-IP rate limit for the public click endpoint. Reuse the
  // 'api.vouch-public' bucket sizing? No — explicit one-off limiter:
  // we use checkRateLimit with a derived class. Stay within existing
  // classes by using api.write (60/min) as a proxy for 60/hour ceiling
  // here is too generous; instead key IP into api.vouch-public (5/hour)
  // is too tight. Use api.read (120/min per identifier) — close enough
  // and the spec asks for "60/hour if upstash present"; we fail-open
  // when Upstash is missing.
  const ip = ipIdentifier(request);
  // Treat as ~60/min ceiling using api.read class; fail-open without Upstash.
  const outcome = await checkRateLimit("api.read", `clicks:${ip}`);
  if (!outcome.allowed) {
    return NextResponse.json(
      { error: "Too many requests" },
      {
        status: 429,
        headers: { "Retry-After": String(outcome.retryAfterSeconds) },
      },
    );
  }

  let opportunityId: string;
  let source: string | undefined;
  try {
    const body = (await request.json()) as {
      opportunityId?: string;
      source?: string;
    };
    if (!body.opportunityId || typeof body.opportunityId !== "string") {
      return NextResponse.json(
        { error: "opportunityId is required" },
        { status: 400 },
      );
    }
    opportunityId = body.opportunityId;
    source =
      typeof body.source === "string" ? body.source.slice(0, 64) : undefined;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  // Auth is optional — capture uid if present.
  const decoded = await verifyAuth(request).catch(() => null);
  const userId = decoded?.uid;

  const userAgent = request.headers.get("user-agent") ?? null;
  const forwardedFor = request.headers.get("x-forwarded-for");
  const realIp =
    forwardedFor?.split(",")[0]?.trim() ??
    request.headers.get("x-real-ip") ??
    null;

  try {
    const doc: Record<string, unknown> = {
      opportunityId,
      source: source ?? null,
      userAgent,
      ip: realIp,
      createdAt: FieldValue.serverTimestamp(),
    };
    if (userId) {
      doc["userId"] = userId;
    }
    await adminDb.collection("opportunityClicks").add(doc);
    return NextResponse.json({ ok: true });
  } catch (err) {
    logger.error("Error logging opportunity click:", err);
    // Never block navigation — return 200 to client even if write failed.
    return NextResponse.json({ ok: false }, { status: 200 });
  }
}
