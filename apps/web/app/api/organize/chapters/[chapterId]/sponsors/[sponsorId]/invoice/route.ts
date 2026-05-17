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
  if (sponsorData["stage"] !== "committed" && sponsorData["stage"] !== "paid") {
    return NextResponse.json(
      { error: "Can only invoice committed or paid sponsors" },
      { status: 400 },
    );
  }

  const body = (await request.json()) as {
    invoiceNumber?: string;
    invoiceUrl?: string;
    dueDate?: string;
  };

  if (!body.invoiceNumber) {
    return NextResponse.json(
      { error: "invoiceNumber is required" },
      { status: 400 },
    );
  }

  if (!body.dueDate) {
    return NextResponse.json({ error: "dueDate is required" }, { status: 400 });
  }

  const dueDate = new Date(body.dueDate);
  if (isNaN(dueDate.getTime())) {
    return NextResponse.json(
      { error: "Invalid dueDate format" },
      { status: 400 },
    );
  }

  await sponsorRef.update({
    invoiceNumber: body.invoiceNumber,
    invoiceUrl: body.invoiceUrl ?? null,
    invoiceDueDate: dueDate,
    invoiceSentAt: FieldValue.serverTimestamp(),
    invoiceSentBy: decoded.uid,
    lastTouch: FieldValue.serverTimestamp(),
    lastTouchBy: decoded.uid,
  });

  return NextResponse.json({ success: true });
}
