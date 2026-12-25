import { z } from "zod";

import { verifyBuilderSubject } from "@/builders/requestAuth";
import { readJsonBody } from "@/lib/http/body";
import { rateLimitResponse } from "@/lib/http/limiterVerdict";
import { noStoreJson } from "@/lib/http/noStoreJson";
import { hasRecentAuth } from "@/lib/http/recentAuth";
import { adminAuth } from "@/services/firebaseAdmin";
import { enforceApiRateLimit } from "@/services/http/requestRateLimit";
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
  const rejected = rateLimitResponse(rateLimit);
  if (rejected) {
    return rejected;
  }

  const decoded = await verifyBuilderSubject(request);
  if (!decoded) {
    return noStoreJson({ error: "Incorrect current password." }, 401);
  }

  if (!hasRecentAuth(decoded)) {
    return noStoreJson({ error: "Incorrect current password." }, 401);
  }

  let submitted: unknown;
  try {
    submitted = await readJsonBody(request);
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
    return noStoreJson({ error: "Password must contain a number" }, 400);
  }

  try {
    await adminAuth.updateUser(decoded.uid, { password: newPassword });
  } catch (err) {
    logger.error("change-password error", err);
    return noStoreJson(
      { error: "Unable to update your password. Try again." },
      500,
    );
  }

  // End every existing session: refresh tokens minted before the change stop
  // working, and checkRevoked verification rejects their ID tokens. The
  // client signs in again with the new password after this response.
  try {
    await adminAuth.revokeRefreshTokens(decoded.uid);
  } catch (err) {
    logger.error("change-password session revocation failed", err);
    return noStoreJson(
      {
        error:
          "Password updated, but other sessions could not be signed out. Try again.",
      },
      500,
    );
  }
  return noStoreJson({ ok: true });
}
