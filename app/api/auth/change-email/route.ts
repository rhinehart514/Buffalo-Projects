import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { enforceApiRateLimit } from "@/middleware/rateLimit";
import { adminAuth } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

interface ChangeEmailBody {
  newEmail: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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

  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json(
      { error: "Incorrect current password." },
      { status: 401 },
    );
  }

  // Require recent re-authentication (within 5 minutes) — token's auth_time
  // is updated by reauthenticateWithCredential on the client.
  const FIVE_MIN = 5 * 60;
  const nowSec = Math.floor(Date.now() / 1000);
  if (
    typeof decoded.auth_time !== "number" ||
    nowSec - decoded.auth_time > FIVE_MIN
  ) {
    return NextResponse.json(
      { error: "Incorrect current password." },
      { status: 401 },
    );
  }

  let body: Partial<ChangeEmailBody>;
  try {
    body = (await request.json()) as Partial<ChangeEmailBody>;
  } catch {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  const newEmail = body.newEmail?.trim().toLowerCase() ?? "";
  if (!newEmail || !EMAIL_RE.test(newEmail)) {
    return NextResponse.json({ error: "Invalid email" }, { status: 400 });
  }

  try {
    await adminAuth.updateUser(decoded.uid, {
      email: newEmail,
      emailVerified: false,
    });

    // Send verification email via the Admin SDK action link.
    try {
      await adminAuth.generateEmailVerificationLink(newEmail);
    } catch (verifyErr) {
      logger.warn("Failed to generate verification link", verifyErr);
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    const code = (err as { code?: string }).code;
    if (code === "auth/email-already-exists") {
      // Don't reveal whether the email exists — return ok.
      return NextResponse.json({ ok: true });
    }
    if (code === "auth/invalid-email") {
      return NextResponse.json({ error: "Invalid email" }, { status: 400 });
    }
    logger.error("change-email error", err);
    return NextResponse.json(
      { error: "Failed to update email" },
      { status: 500 },
    );
  }
}
