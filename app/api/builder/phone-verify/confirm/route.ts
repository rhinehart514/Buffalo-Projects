import crypto from "node:crypto";

import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";
import { z } from "zod";

import { verifyAuth } from "@/lib/auth";
import { enforce } from "@/lib/rateLimit";
import { adminDb } from "@/services/firebaseAdmin";

const Body = z.object({ code: z.string().regex(/^\d{6}$/) });

const CODE_TTL_MS = 10 * 60 * 1000;

/**
 * POST /api/builder/phone-verify/confirm
 * Confirm the 6-digit code and set phoneVerified = true.
 */
export async function POST(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json(
      { error: "Unauthorized", code: "AUTH_REQUIRED" },
      { status: 401 },
    );
  }
  const rl = await enforce("api.write", `phone-verify-confirm:${decoded.uid}`);
  if (rl) {
    return rl;
  }

  const raw: unknown = await request.json().catch(() => null);
  const parsed = Body.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid code", code: "EVIDENCE_VALIDATION" },
      { status: 400 },
    );
  }

  const ref = adminDb
    .collection("builders")
    .doc(decoded.uid)
    .collection("notificationPrefs")
    .doc("default");
  const snap = await ref.get();
  const data = snap.data();
  const pendingHash = (data?.["sms"] as Record<string, unknown> | undefined)?.[
    "pendingCodeHash"
  ] as string | undefined;
  const pendingIssued = (
    data?.["sms"] as Record<string, unknown> | undefined
  )?.["pendingCodeIssuedAt"];
  if (!pendingHash) {
    return NextResponse.json(
      { error: "No verification pending", code: "SMS_NO_PENDING" },
      { status: 400 },
    );
  }

  const issuedMs =
    pendingIssued &&
    typeof (pendingIssued as { toMillis?: () => number }).toMillis ===
      "function"
      ? (pendingIssued as { toMillis: () => number }).toMillis()
      : 0;
  if (issuedMs && Date.now() - issuedMs > CODE_TTL_MS) {
    return NextResponse.json(
      { error: "Code expired", code: "SMS_CODE_EXPIRED" },
      { status: 400 },
    );
  }

  const submittedHash = crypto
    .createHash("sha256")
    .update(parsed.data.code)
    .digest("hex");

  const match =
    Buffer.from(submittedHash).length === Buffer.from(pendingHash).length &&
    crypto.timingSafeEqual(
      Buffer.from(submittedHash),
      Buffer.from(pendingHash),
    );

  if (!match) {
    return NextResponse.json(
      { error: "Wrong code", code: "SMS_CODE_INVALID" },
      { status: 400 },
    );
  }

  await ref.set(
    {
      sms: {
        phoneVerified: true,
        phoneVerifiedAt: FieldValue.serverTimestamp(),
        pendingCodeHash: FieldValue.delete(),
        pendingCodeIssuedAt: FieldValue.delete(),
      },
      builderId: decoded.uid,
    },
    { merge: true },
  );

  return NextResponse.json({ ok: true });
}
