import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { enforceApiRateLimit } from "@/middleware/rateLimit";
import { adminAuth } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

interface ChangePasswordBody {
  newPassword: string;
}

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

  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json(
      { error: "Incorrect current password." },
      { status: 401 },
    );
  }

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

  let body: Partial<ChangePasswordBody>;
  try {
    body = (await request.json()) as Partial<ChangePasswordBody>;
  } catch {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  const newPassword = body.newPassword ?? "";
  if (newPassword.length < 8) {
    return NextResponse.json(
      { error: "Password must be at least 8 characters" },
      { status: 400 },
    );
  }
  if (!/[A-Z]/.test(newPassword)) {
    return NextResponse.json(
      { error: "Password must contain an uppercase letter" },
      { status: 400 },
    );
  }
  if (!/[0-9]/.test(newPassword)) {
    return NextResponse.json(
      { error: "Password must contain a number" },
      { status: 400 },
    );
  }

  try {
    await adminAuth.updateUser(decoded.uid, { password: newPassword });
    return NextResponse.json({ ok: true });
  } catch (err) {
    logger.error("change-password error", err);
    return NextResponse.json(
      { error: "Failed to update password" },
      { status: 500 },
    );
  }
}
