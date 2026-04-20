import crypto from "node:crypto";

import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";
import { z } from "zod";

import { verifyAuth } from "@/lib/auth";
import { enforce } from "@/lib/rateLimit";
import { adminDb } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

const Body = z.object({
  phoneNumber: z
    .string()
    .regex(/^\+\d{8,15}$/, "Must be E.164 (+countrycode...)"),
});

/**
 * POST /api/builder/me/notifications/phone/verify-start
 * Issue a 6-digit verification code to the phone number via Twilio.
 */
export async function POST(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json(
      { error: "Unauthorized", code: "AUTH_REQUIRED" },
      { status: 401 },
    );
  }
  const rl = await enforce("api.write", `phone-verify-start:${decoded.uid}`);
  if (rl) {
    return rl;
  }

  const raw: unknown = await request.json().catch(() => null);
  const parsed = Body.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid phone number", code: "INVALID_PHONE" },
      { status: 400 },
    );
  }

  const accountSid = process.env["TWILIO_ACCOUNT_SID"];
  const authToken = process.env["TWILIO_AUTH_TOKEN"];
  const fromNumber = process.env["TWILIO_FROM_NUMBER"];
  if (!accountSid || !authToken || !fromNumber) {
    return NextResponse.json(
      { error: "SMS not configured", code: "SMS_NOT_CONFIGURED" },
      { status: 500 },
    );
  }

  const code = String(crypto.randomInt(100000, 1000000));
  const codeHash = crypto.createHash("sha256").update(code).digest("hex");

  const ref = adminDb
    .collection("builders")
    .doc(decoded.uid)
    .collection("notificationPrefs")
    .doc("default");

  await ref.set(
    {
      builderId: decoded.uid,
      sms: {
        phoneNumber: parsed.data.phoneNumber,
        phoneVerified: false,
        pendingCodeHash: codeHash,
        pendingCodeIssuedAt: FieldValue.serverTimestamp(),
      },
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true },
  );

  try {
    const auth = Buffer.from(`${accountSid}:${authToken}`).toString("base64");
    const form = new URLSearchParams({
      To: parsed.data.phoneNumber,
      From: fromNumber,
      Body: `Your Buffalo Projects code: ${code}`,
    });
    const res = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`,
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${auth}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: form,
      },
    );
    if (!res.ok) {
      logger.error("twilio send failed", { status: res.status });
      return NextResponse.json(
        { error: "Could not send code", code: "SMS_SEND_FAILED" },
        { status: 502 },
      );
    }
  } catch (err) {
    logger.error("twilio send error", err);
    return NextResponse.json(
      { error: "Could not send code", code: "SMS_SEND_FAILED" },
      { status: 502 },
    );
  }

  return NextResponse.json({ ok: true });
}
