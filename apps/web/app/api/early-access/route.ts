import { createHash } from "node:crypto";

import { z } from "zod";

import { readTextWithinLimit } from "@/lib/http/body";
import { CACHE_CONTROL } from "@/lib/http/cache";
import { isTrustedSiteOrigin } from "@/lib/http/origin";
import { enforce, ipIdentifier } from "@/lib/http/rateLimit";
import { jsonResponse } from "@/lib/http/response";
import { adminDb } from "@/services/firebaseAdmin";
import { getSiteUrl } from "@/utils/env";

export const runtime = "nodejs";

const inputSchema = z
  .object({
    email: z
      .string()
      .trim()
      .email()
      .max(254)
      .transform((email) => email.toLowerCase()),
    organization: z.string().trim().min(1).max(160),
    interest: z.string().trim().max(2000),
    // Asked by an earlier version of the form; kept so its requests still parse.
    lightcast: z.enum(["yes", "exploring", "unsure"]).optional(),
    consent: z.literal(true),
    website: z.string().max(500),
  })
  .strict();

function json(body: object, status = 200) {
  return jsonResponse(body, {
    status,
    headers: { "Cache-Control": CACHE_CONTROL.noStore },
  });
}

export async function POST(request: Request) {
  try {
    if (
      !isTrustedSiteOrigin(
        request,
        new URL(getSiteUrl()).origin,
        process.env.NODE_ENV === "production",
      )
    ) {
      return json({ error: "Forbidden" }, 403);
    }

    const limited = await enforce(
      "api.early-access-public",
      ipIdentifier(request),
    );
    if (limited) {
      return limited;
    }
    const raw = await readTextWithinLimit(request, 12000);
    if (raw === null) {
      return json({ error: "Request is too long." }, 413);
    }
    let body: unknown;
    try {
      body = JSON.parse(raw);
    } catch {
      return json({ error: "Enter your details." }, 400);
    }
    const parsed = inputSchema.safeParse(body);
    if (!parsed.success) {
      return json(
        {
          error:
            "Enter a valid email and organization, and agree to be contacted.",
        },
        400,
      );
    }
    if (parsed.data.website) {
      return json({ status: "received" }, 201);
    }

    const { website: _website, ...details } = parsed.data;
    const id = createHash("sha256")
      .update(`lightcast:${details.email}`)
      .digest("hex");
    const reference = adminDb.collection("earlyAccessRequests").doc(id);
    await adminDb.runTransaction(async (transaction) => {
      const existing = await transaction.get(reference);
      // Repeated requests never overwrite another request's details or expose membership.
      if (!existing.exists) {
        transaction.create(reference, {
          ...details,
          source: "lightcast-early-access",
          status: "received",
          consentVersion: "early-testing-contact-v1",
          createdAt: new Date().toISOString(),
        });
      }
    });
    return json({ status: "received" }, 201);
  } catch {
    return json(
      { error: "Your request could not be saved. Please try again." },
      503,
    );
  }
}
