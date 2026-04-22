import { createHmac, timingSafeEqual } from "crypto";

/**
 * Cron auth: accept either Vercel's signed cron header or a shared
 * `CRON_SECRET` Bearer token (for manual / local invocations).
 */
export function isAuthorizedCron(request: Request): boolean {
  const cronSecret = process.env["CRON_SECRET"];
  if (!cronSecret) {
    return false;
  }

  // Check Vercel's signed cron header first
  const vercelSignature = request.headers.get("x-vercel-cron-signature");
  if (vercelSignature) {
    // Verify the signature using HMAC-SHA256
    // Vercel signs the request body (empty for cron) with the CRON_SECRET
    const expectedSignature = createHmac("sha256", cronSecret)
      .update("")
      .digest("hex");

    try {
      const sigBuffer = Buffer.from(vercelSignature, "hex");
      const expectedBuffer = Buffer.from(expectedSignature, "hex");
      if (
        sigBuffer.length === expectedBuffer.length &&
        timingSafeEqual(sigBuffer, expectedBuffer)
      ) {
        return true;
      }
    } catch {
      // Invalid signature format
    }
  }

  // Fallback: Bearer token for manual/local invocations
  const authHeader = request.headers.get("authorization");
  return Boolean(authHeader === `Bearer ${cronSecret}`);
}
