import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { requireRole } from "@/lib/roleAuth";
import { adminDb } from "@/services/firebaseAdmin";

interface Params {
  params: Promise<{ chapterId: string; sponsorId: string }>;
}

const VALID_STAGES = ["prospect", "meeting", "committed", "paid", "declined"];
const STAGE_ORDER = ["prospect", "meeting", "committed", "paid"];

export async function GET(request: Request, { params }: Params) {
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

  const historySnap = await sponsorRef
    .collection("stageHistory")
    .orderBy("changedAt", "desc")
    .limit(20)
    .get();

  const history = historySnap.docs.map((doc) => doc.data());

  return NextResponse.json({
    sponsor: { id: sponsorSnap.id, ...sponsorSnap.data() },
    stageHistory: history,
  });
}

export async function PATCH(request: Request, { params }: Params) {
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

  const currentData = sponsorSnap.data() as Record<string, unknown>;
  const currentStage = currentData["stage"] as string;

  const body = (await request.json()) as {
    companyName?: string;
    contactName?: string;
    contactEmail?: string;
    contactPhone?: string;
    stage?: string;
    tier?: string;
    amount?: number;
    demoDayAccess?: boolean;
    recruitingAccess?: boolean;
    cohortId?: string;
    logoUrl?: string;
    websiteUrl?: string;
    notes?: string;
  };

  const updates: Record<string, unknown> = {
    lastTouch: FieldValue.serverTimestamp(),
    lastTouchBy: decoded.uid,
    updatedAt: FieldValue.serverTimestamp(),
  };

  if (body.companyName !== undefined) {
    updates["companyName"] = body.companyName.trim();
  }
  if (body.contactName !== undefined) {
    updates["contactName"] = body.contactName?.trim() ?? null;
  }
  if (body.contactEmail !== undefined) {
    updates["contactEmail"] = body.contactEmail?.toLowerCase().trim() ?? null;
  }
  if (body.contactPhone !== undefined) {
    updates["contactPhone"] = body.contactPhone?.trim() ?? null;
  }
  if (body.tier !== undefined) {
    updates["tier"] = body.tier;
  }
  if (body.amount !== undefined) {
    updates["amount"] = body.amount;
  }
  if (body.demoDayAccess !== undefined) {
    updates["demoDayAccess"] = body.demoDayAccess;
  }
  if (body.recruitingAccess !== undefined) {
    updates["recruitingAccess"] = body.recruitingAccess;
  }
  if (body.cohortId !== undefined) {
    updates["cohortId"] = body.cohortId;
  }
  if (body.logoUrl !== undefined) {
    updates["logoUrl"] = body.logoUrl;
  }
  if (body.websiteUrl !== undefined) {
    updates["websiteUrl"] = body.websiteUrl;
  }
  if (body.notes !== undefined) {
    updates["notes"] = body.notes?.trim() ?? null;
  }

  if (body.stage !== undefined && body.stage !== currentStage) {
    if (!VALID_STAGES.includes(body.stage)) {
      return NextResponse.json(
        { error: "Invalid stage: " + body.stage },
        { status: 400 },
      );
    }

    if (currentStage !== "declined" && body.stage !== "declined") {
      const currentIndex = STAGE_ORDER.indexOf(currentStage);
      const newIndex = STAGE_ORDER.indexOf(body.stage);
      if (newIndex < currentIndex && currentStage !== "paid") {
        return NextResponse.json(
          { error: "Cannot move stage backward (except to declined)" },
          { status: 400 },
        );
      }
    }

    updates["stage"] = body.stage;

    await sponsorRef.collection("stageHistory").add({
      fromStage: currentStage,
      toStage: body.stage,
      changedAt: FieldValue.serverTimestamp(),
      changedBy: decoded.uid,
    });

    if (body.stage === "committed") {
      updates["committedAt"] = FieldValue.serverTimestamp();
    }
    if (body.stage === "paid") {
      updates["paidAt"] = FieldValue.serverTimestamp();
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-argument
  await sponsorRef.update(updates as any);

  return NextResponse.json({ success: true });
}

export async function DELETE(request: Request, { params }: Params) {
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

  const data = sponsorSnap.data() as Record<string, unknown>;
  if (data["stage"] === "paid") {
    return NextResponse.json(
      { error: "Cannot delete a paid sponsor" },
      { status: 400 },
    );
  }

  await sponsorRef.delete();

  return NextResponse.json({ success: true });
}
