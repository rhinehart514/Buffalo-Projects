import { createHmac } from "node:crypto";

import { adminDb } from "@/services/firebaseAdmin";

/** A shared sliding window; transactions serialize simultaneous requests. */
export async function checkFirestoreRateLimit(
  scope: string,
  identifier: string,
  limit: number,
  windowSeconds: number,
) {
  const encoded = process.env["FIREBASE_SERVICE_ACCOUNT_BASE64"];
  // SAFETY: this is the server's Firebase credential JSON, also consumed by
  // firebase-admin. Missing or invalid keys make HMAC/initialization fail closed.
  const secret = encoded
    ? (
        JSON.parse(Buffer.from(encoded, "base64").toString("utf8")) as {
          private_key?: string;
        }
      ).private_key
    : process.env["COHORT_INTEREST_ID_SECRET"];
  if (!secret) {
    throw new Error("Distributed rate limit identifier secret is missing");
  }
  // Never store IP addresses or user identifiers in rate-limit documents.
  const key = createHmac("sha256", secret)
    .update(`${scope}:${identifier}`)
    .digest("hex");
  const reference = adminDb.collection("requestLimits").doc(key);
  return adminDb.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(reference);
    const now = Date.now();
    const stored: unknown = snapshot.data()?.["requests"];
    if (
      stored !== undefined &&
      (!Array.isArray(stored) ||
        !stored.every(
          (value: unknown) =>
            typeof value === "number" && Number.isFinite(value),
        ))
    ) {
      throw new Error("Invalid distributed rate limit window");
    }
    const requests = ((stored ?? []) as number[]).filter(
      (time) => time > now - windowSeconds * 1000,
    );
    const allowed = requests.length < limit;
    if (allowed) {
      requests.push(now);
      transaction.set(reference, {
        requests,
        expiresAt: new Date(now + windowSeconds * 1000),
      });
    }
    const resetEpochMs = Math.min(...requests) + windowSeconds * 1000;
    return {
      allowed,
      limit,
      remaining: Math.max(0, limit - requests.length),
      resetEpochMs,
      retryAfterSeconds: allowed
        ? 0
        : Math.max(1, Math.ceil((resetEpochMs - now) / 1000)),
    };
  });
}
