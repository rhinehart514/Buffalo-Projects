import { z } from "zod";

import { verifyBuilderSubject } from "@/lib/networkAuth";
import { noStoreJson } from "@/lib/noStoreJson";
import { enforceApiRateLimit } from "@/middleware/rateLimit";
import { adminAuth } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

const changePasswordBodySchema = z.object({ newPassword: z.string() });


/**
 * POST /api/auth/change-password
 *
 * Auth: Bearer ID token. Client must call `reauthenticateWithCredential`
 * with the current password BEFORE this request. We require `auth_time`
 * within 5 minutes as proof of valid current password.
 *
 * Body: { newPassword } — 8+ chars, 1 uppercase, 1 number (matches /signup).
 *
 * 401: invalid/missing token or stale auth (interpreted as bad current pw).
 * 400: weak newPassword.
 */
export async function POST(request: Request) {
  const rateLimit = await enforceApiRateLimit(request);
  if (!rateLimit.allowed && rateLimit.response) {
    return rateLimit.response;
  }

  const decoded = await verifyBuilderSubject(request);
  if (!decoded) {
    return noStoreJson({ error: "Incorrect current password." }, 401);
  }

  const FIVE_MIN = 5 * 60;
  const nowSec = Math.floor(Date.now() / 1000);
  const authTime = z.number().safeParse(decoded.authTime);
  if (
    !authTime.success ||
    nowSec - authTime.data > FIVE_MIN
  ) {
    return noStoreJson({ error: "Incorrect current password." }, 401);
  }

  let submitted: unknown;
  try {
    submitted = await request.json();
  } catch {
    return noStoreJson({ error: "Invalid body" }, 400);
  }

  const parsed = changePasswordBodySchema.safeParse(submitted);
  if (!parsed.success) {
    return noStoreJson(
      { error: "Password must be at least 8 characters" },
      400,
    );
  }
  const newPassword = parsed.data.newPassword;
  if (newPassword.length < 8) {
    return noStoreJson(
      { error: "Password must be at least 8 characters" },
      400,
    );
  }
  if (!/[A-Z]/.test(newPassword)) {
    return noStoreJson(
      { error: "Password must contain an uppercase letter" },
      400,
    );
  }
  if (!/[0-9]/.test(newPassword)) {
    return noStoreJson(
      { error: "Password must contain a number" },
      400,
    );
  }

  try {
    await adminAuth.updateUser(decoded.uid, { password: newPassword });
    return noStoreJson({ ok: true });
  } catch (err) {
    logger.error("change-password error", err);
    return noStoreJson({ error: "Failed to update password" }, 500);
  }
}
