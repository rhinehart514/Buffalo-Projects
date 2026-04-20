import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { requireRole } from "@/lib/roleAuth";
import { adminDb } from "@/services/firebaseAdmin";

interface Params {
  params: Promise<{ chapterId: string; agreementId: string }>;
}

export async function POST(request: Request, { params }: Params) {
  const { chapterId, agreementId } = await params;
  const decoded = await requireRole(request, "admin");

  if (!decoded) {
    const organizerDecoded = await requireRole(request, "organizer", {
      chapterId,
    });
    if (!organizerDecoded) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  }

  const agreementRef = adminDb
    .collection("chapters")
    .doc(chapterId)
    .collection("agreements")
    .doc(agreementId);

  const agreementSnap = await agreementRef.get();
  if (!agreementSnap.exists) {
    return NextResponse.json(
      { error: "Agreement not found" },
      { status: 404 },
    );
  }

  const agreementData = agreementSnap.data() as Record<string, unknown>;

  if (agreementData["stage"] === "ended") {
    return NextResponse.json(
      { error: "Agreement has already ended" },
      { status: 400 },
    );
  }

  await agreementRef.update({
    stage: "ended",
    termEnd: new Date(),
    endedAt: FieldValue.serverTimestamp(),
    endedBy: decoded?.uid ?? "organizer",
    updatedAt: FieldValue.serverTimestamp(),
  });

  return NextResponse.json({ success: true });
}
