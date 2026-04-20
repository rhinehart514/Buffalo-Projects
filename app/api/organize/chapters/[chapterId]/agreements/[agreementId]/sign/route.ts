import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { decodeBearer, requireRole } from "@/lib/roleAuth";
import { adminDb } from "@/services/firebaseAdmin";

interface Params {
  params: Promise<{ chapterId: string; agreementId: string }>;
}

export async function POST(request: Request, { params }: Params) {
  const { chapterId, agreementId } = await params;

  const decoded = await decodeBearer(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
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

  const body = (await request.json()) as {
    side?: "chapter" | "partner";
  };

  if (!body.side || !["chapter", "partner"].includes(body.side)) {
    return NextResponse.json(
      { error: "side must be 'chapter' or 'partner'" },
      { status: 400 },
    );
  }

  if (body.side === "chapter") {
    const isOrganizer = await requireRole(request, "organizer", { chapterId });
    if (!isOrganizer) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (agreementData["signedByChapter"]) {
      return NextResponse.json(
        { error: "Chapter has already signed" },
        { status: 400 },
      );
    }

    const updates: Record<string, unknown> = {
      signedByChapter: true,
      signedByChapterAt: FieldValue.serverTimestamp(),
      signedByChapterBy: decoded.uid,
      updatedAt: FieldValue.serverTimestamp(),
    };

    if (agreementData["signedByPartner"]) {
      updates["stage"] = "active";
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-argument
    await agreementRef.update(updates as any);
  } else {
    const partnerId = agreementData["partnerId"] as string;
    const partnerSnap = await adminDb
      .collection("organizations")
      .doc(partnerId)
      .get();

    if (!partnerSnap.exists) {
      return NextResponse.json(
        { error: "Partner organization not found" },
        { status: 404 },
      );
    }

    const partnerData = partnerSnap.data() as Record<string, unknown>;
    const memberUids = (partnerData["memberUids"] ?? []) as string[];

    if (!memberUids.includes(decoded.uid)) {
      return NextResponse.json(
        { error: "You are not a member of the partner organization" },
        { status: 403 },
      );
    }

    if (agreementData["signedByPartner"]) {
      return NextResponse.json(
        { error: "Partner has already signed" },
        { status: 400 },
      );
    }

    const updates: Record<string, unknown> = {
      signedByPartner: true,
      signedByPartnerAt: FieldValue.serverTimestamp(),
      signedByPartnerBy: decoded.uid,
      updatedAt: FieldValue.serverTimestamp(),
    };

    if (agreementData["signedByChapter"]) {
      updates["stage"] = "active";
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-argument
    await agreementRef.update(updates as any);
  }

  return NextResponse.json({ success: true });
}
