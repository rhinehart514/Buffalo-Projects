import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { requireRole } from "@/lib/roleAuth";
import { adminDb } from "@/services/firebaseAdmin";

interface Params {
  params: Promise<{ chapterId: string; sponsorId: string }>;
}

export async function POST(request: Request, { params }: Params) {
  const { chapterId, sponsorId } = await params;
  const decoded = await requireRole(request, "organizer", { chapterId });
  if (!decoded) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const sponsorRef = adminDb
    .collection("chapters")
    .doc(chapterId)
    .collection("sponsors")
    .doc(sponsorId);

  const sponsorSnap = await sponsorRef.get();
  if (!sponsorSnap.exists) {
    return NextResponse.json({ error: "Sponsor not found" }, { status: 404 });
  }

  const sponsorData = sponsorSnap.data() as Record<string, unknown>;
  if (sponsorData["stage"] === "paid") {
    return NextResponse.json(
      { error: "Sponsor is already marked as paid" },
      { status: 400 },
    );
  }

  const body = (await request.json()) as {
    paidAt?: string;
    amountReceived?: number;
    method?: "wire" | "check" | "ach" | "other";
    reference?: string;
  };

  if (!body.amountReceived) {
    return NextResponse.json(
      { error: "amountReceived is required" },
      { status: 400 },
    );
  }

  const paidAt = body.paidAt ? new Date(body.paidAt) : new Date();
  if (isNaN(paidAt.getTime())) {
    return NextResponse.json(
      { error: "Invalid paidAt format" },
      { status: 400 },
    );
  }

  const previousStage = sponsorData["stage"] as string;

  await sponsorRef.collection("stageHistory").add({
    fromStage: previousStage,
    toStage: "paid",
    changedAt: FieldValue.serverTimestamp(),
    changedBy: decoded.uid,
  });

  await sponsorRef.collection("payments").add({
    amountReceived: body.amountReceived,
    method: body.method ?? "other",
    reference: body.reference ?? null,
    paidAt,
    recordedAt: FieldValue.serverTimestamp(),
    recordedBy: decoded.uid,
  });

  await sponsorRef.update({
    stage: "paid",
    paidAt,
    paidAmount: body.amountReceived,
    paymentMethod: body.method ?? "other",
    paymentReference: body.reference ?? null,
    lastTouch: FieldValue.serverTimestamp(),
    lastTouchBy: decoded.uid,
  });

  const chapterRef = adminDb.collection("chapters").doc(chapterId);
  await chapterRef.update({
    "stats.totalSponsorRevenue": FieldValue.increment(body.amountReceived),
    updatedAt: FieldValue.serverTimestamp(),
  });

  return NextResponse.json({ success: true });
}
