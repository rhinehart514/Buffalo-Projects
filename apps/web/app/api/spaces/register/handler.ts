import { createHash } from "node:crypto";

import { z } from "zod";

import { readTextWithinLimit } from "@/lib/http/body";
import { CACHE_CONTROL } from "@/lib/http/cache";
import { rateLimitResponse } from "@/lib/http/limiterVerdict";
import { verifyNetworkSubject } from "@/lib/http/networkAuth";
import { enforceApiRateLimit } from "@/lib/http/requestRateLimit";
import { jsonResponse } from "@/lib/http/response";
import { adminDb } from "@/services/firebaseAdmin";

const registration = z
  .object({
    name: z.string().trim().min(1).max(160),
    address: z.string().trim().min(5).max(400),
    description: z.string().trim().min(10).max(2000),
  })
  .strict();

export function createSpaceRegistrationHandler(
  limit: typeof enforceApiRateLimit = enforceApiRateLimit,
) {
  return async function POST(request: Request) {
    const rateLimit = await limit(request);
    const rejected = rateLimitResponse(rateLimit);
    if (rejected) {
      return rejected;
    }
    const subject = await verifyNetworkSubject(request);
    if (!subject) {
      return jsonResponse(
        { error: "Sign in to register your space." },
        { status: 401 },
      );
    }
    if (!subject.email || !subject.emailVerified) {
      return jsonResponse(
        { error: "Verify your email before registering a space." },
        {
          status: 403,
          headers: { "Cache-Control": CACHE_CONTROL.privateNoStore },
        },
      );
    }
    const body = await readTextWithinLimit(request, 12000);
    if (body === null) {
      return jsonResponse(
        { error: "Registration is too long." },
        { status: 413 },
      );
    }
    let parsed;
    try {
      parsed = registration.safeParse(JSON.parse(body));
    } catch {
      return jsonResponse(
        { error: "Enter your space details." },
        { status: 400 },
      );
    }
    if (!parsed.success) {
      return jsonResponse(
        {
          error:
            "Enter a space name, address, and a description of at least 10 characters.",
        },
        { status: 400 },
      );
    }
    const data = parsed.data;
    const id = createHash("sha256")
      .update(
        JSON.stringify([
          subject.uid,
          data.name.toLowerCase(),
          data.address.toLowerCase(),
        ]),
      )
      .digest("hex");
    try {
      const reference = adminDb.collection("spaceRegistrations").doc(id);
      await adminDb.runTransaction(async (transaction) => {
        const existing = await transaction.get(reference);
        if (!existing.exists) {
          transaction.create(reference, {
            ...data,
            subjectId: subject.uid,
            contactEmail: subject.email,
            status: "received",
            createdAt: new Date().toISOString(),
          });
        }
      });
      return jsonResponse(
        { id, status: "received" },
        {
          status: 201,
          headers: { "Cache-Control": CACHE_CONTROL.privateNoStore },
        },
      );
    } catch {
      return jsonResponse(
        { error: "Your registration could not be saved. Please try again." },
        { status: 503 },
      );
    }
  };
}
