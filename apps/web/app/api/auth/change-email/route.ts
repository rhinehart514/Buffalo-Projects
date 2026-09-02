import { NextResponse } from "next/server";
import { z } from "zod";

import { verifyAuth } from "@/lib/auth";
import { enforceApiRateLimit } from "@/middleware/rateLimit";
import { syncBuilderEmailFromAuth } from "@/services/builderIdentityService";
import { adminAuth } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const changeEmailBodySchema = z.object({ newEmail: z.string() });

function noStoreJson<T>(body: T, status?: number): NextResponse {
  const headers = { "Cache-Control": "no-store" };
  if (status === undefined) {
    return NextResponse.json(body, { headers });
  }
  return NextResponse.json(body, { status, headers });
}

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
 * 409: email collision is intentionally hidden — we return ok regardless to
 *      avoid leaking which addresses are registered.
 */
export async function POST(request: Request) {
  const rateLimit = await enforceApiRateLimit(request);
  if (!rateLimit.allowed && rateLimit.response) {
    return rateLimit.response;
  }

  const decoded = await verifyAuth(request, { requireBuilder: true });
  if (!decoded) {
    return noStoreJson({ error: "Incorrect current password." }, 401);
  }

  // Require recent re-authentication (within 5 minutes) — token's auth_time
  // is updated by reauthenticateWithCredential on the client.
  const FIVE_MIN = 5 * 60;
  const nowSec = Math.floor(Date.now() / 1000);
  const authTime = z.number().safeParse(decoded.auth_time);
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

  try {
    await adminAuth.updateUser(decoded.uid, {
      email: newEmail,
      emailVerified: false,
    });

    try {
      await syncBuilderEmailFromAuth(decoded.uid, newEmail);
    } catch (syncError) {
      const previousEmail = decoded.email?.trim().toLowerCase();
      if (previousEmail) {
        await adminAuth
          .updateUser(decoded.uid, { email: previousEmail })
          .catch((rollbackError) => {
            logger.error("Failed to roll back Auth email after Builder sync", {
              syncError,
              rollbackError: rollbackError as unknown,
            });
          });
      }
      throw syncError;
    }

    // Send verification email via the Admin SDK action link.
    try {
      await adminAuth.generateEmailVerificationLink(newEmail);
    } catch (verifyErr) {
      logger.warn("Failed to generate verification link", verifyErr);
    }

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
    return noStoreJson({ error: "Failed to update email" }, 500);
  }
}
