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

  const body = (await request.json()) as {
    intent?: "reminder" | "meeting-scheduling" | "close-asking" | "thank-you";
  };

  if (
    !body.intent ||
    !["reminder", "meeting-scheduling", "close-asking", "thank-you"].includes(
      body.intent,
    )
  ) {
    return NextResponse.json(
      {
        error:
          "intent must be one of: reminder, meeting-scheduling, close-asking, thank-you",
      },
      { status: 400 },
    );
  }

  return NextResponse.json(
    { error: "Operator Agent followup draft not yet implemented" },
    { status: 501 },
  );
}
