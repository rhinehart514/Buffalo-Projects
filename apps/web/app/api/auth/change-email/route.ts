import { z } from "zod";

import { verifyBuilderSubject } from "@/lib/networkAuth";
import { noStoreJson } from "@/lib/noStoreJson";
import { enforceApiRateLimit } from "@/middleware/rateLimit";
import { adminAuth } from "@/services/firebaseAdmin";
import { configuredMailer } from "@/services/mailer";
import { logger } from "@/utils/logger";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const changeEmailBodySchema = z.object({ newEmail: z.string() });

/**
 * POST /api/auth/change-email
 *
 * Auth: Bearer ID token. The client must call
 * `reauthenticateWithCredential(user, EmailAuthProvider.credential(...))`
 * BEFORE this request and then send the freshly-minted ID token. We require
 * `auth_time` within the last 5 minutes as proof of recent reauth.
 *
 * Body: { newEmail }
 *
 * 401: missing/invalid token, or stale (no recent reauth → bad current password).
 * 400: invalid newEmail.
 * A successful request only sends a verify-and-change link. Firebase changes
 * the address after its owner confirms; no profile data changes beforehand.
 */
export async function POST(request: Request) {
  const rateLimit = await enforceApiRateLimit(request);
  if (!rateLimit.allowed && rateLimit.response) {
    return rateLimit.response;
  }

  const decoded = await verifyBuilderSubject(request, { requireBuilder: true });
  if (!decoded) {
    return noStoreJson({ error: "Incorrect current password." }, 401);
  }

  // Require recent re-authentication (within 5 minutes) — token's auth_time
  // is updated by reauthenticateWithCredential on the client.
  const FIVE_MIN = 5 * 60;
  const nowSec = Math.floor(Date.now() / 1000);
  const authTime = z.number().safeParse(decoded.authTime);
  if (!authTime.success || nowSec - authTime.data > FIVE_MIN) {
    return noStoreJson({ error: "Incorrect current password." }, 401);
  }

  let submitted: unknown;
  try {
    submitted = await request.json();
  } catch {
    return noStoreJson({ error: "Invalid body" }, 400);
  }

  const parsed = changeEmailBodySchema.safeParse(submitted);
  if (!parsed.success) {
    return noStoreJson({ error: "Invalid email" }, 400);
  }
  const newEmail = parsed.data.newEmail.trim().toLowerCase();
  if (!newEmail || !EMAIL_RE.test(newEmail)) {
    return noStoreJson({ error: "Invalid email" }, 400);
  }

  const currentEmail = decoded.email?.trim().toLowerCase();
  if (!currentEmail) {
    return noStoreJson({ error: "Current email is unavailable" }, 400);
  }
  if (currentEmail === newEmail) {
    return noStoreJson({ ok: true });
  }

  try {
    const mailer = await configuredMailer();
    if (!mailer) {
      throw new Error("No mail provider configured");
    }
    const link = await adminAuth.generateVerifyAndChangeEmailLink(
      currentEmail,
      newEmail,
    );
    await mailer.send({
      to: newEmail,
      subject: "Confirm your new Buffalo Projects email",
      text: `Confirm your new email address by opening this link:\n\n${link}\n\nIf you did not request this change, you can ignore this message.`,
    });
    return noStoreJson({ ok: true });
  } catch (err) {
    const providerError = z
      .object({ code: z.string().optional() })
      .safeParse(err);
    const code = providerError.success ? providerError.data.code : undefined;
    if (code === "auth/email-already-exists") {
      // Don't reveal whether the email exists — return ok.
      return noStoreJson({ ok: true });
    }
    if (code === "auth/invalid-email") {
      return noStoreJson({ error: "Invalid email" }, 400);
    }
    logger.error("change-email error", err);
    return noStoreJson({ error: "Could not send confirmation email" }, 503);
  }
}
