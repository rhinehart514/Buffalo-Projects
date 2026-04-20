import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { requireRole } from "@/lib/roleAuth";
import { adminDb } from "@/services/firebaseAdmin";

interface Params {
  params: Promise<{ chapterId: string }>;
}

const VALID_STAGES = ["prospect", "meeting", "committed", "paid", "declined"];

export async function GET(request: Request, { params }: Params) {
  const { chapterId } = await params;
  const decoded = await requireRole(request, "organizer", { chapterId });
  if (!decoded) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const stage = searchParams.get("stage");
  const cohortId = searchParams.get("cohortId");

  const sponsorsRef = adminDb
    .collection("chapters")
    .doc(chapterId)
    .collection("sponsors");

  const snap =
    stage && VALID_STAGES.includes(stage)
      ? await sponsorsRef
          .where("stage", "==", stage)
          .orderBy("lastTouch", "desc")
          .get()
      : await sponsorsRef.orderBy("lastTouch", "desc").get();

  const sponsors = snap.docs
    .filter((doc) => {
      if (!cohortId) {
        return true;
      }
      const data = doc.data() as Record<string, unknown>;
      return data["cohortId"] === cohortId;
    })
    .map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }));

  return NextResponse.json({ sponsors });
}

export async function POST(request: Request, { params }: Params) {
  const { chapterId } = await params;
  const decoded = await requireRole(request, "organizer", { chapterId });
  if (!decoded) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const chapterSnap = await adminDb.collection("chapters").doc(chapterId).get();
  if (!chapterSnap.exists) {
    return NextResponse.json({ error: "Chapter not found" }, { status: 404 });
  }

  const body = (await request.json()) as {
    companyName?: string;
    contactName?: string;
    contactEmail?: string;
    contactPhone?: string;
    stage?: string;
    tier?: string;
    amount?: number;
    amountCurrency?: string;
    demoDayAccess?: boolean;
    recruitingAccess?: boolean;
    cohortId?: string;
    logoUrl?: string;
    websiteUrl?: string;
    notes?: string;
  };

  if (!body.companyName?.trim()) {
    return NextResponse.json(
      { error: "companyName is required" },
      { status: 400 },
    );
  }

  if (!body.stage || !VALID_STAGES.includes(body.stage)) {
    return NextResponse.json(
      { error: "stage must be one of: " + VALID_STAGES.join(", ") },
      { status: 400 },
    );
  }

  const sponsorRef = adminDb
    .collection("chapters")
    .doc(chapterId)
    .collection("sponsors")
    .doc();

  const now = FieldValue.serverTimestamp();

  const sponsor = {
    chapterId,
    companyName: body.companyName.trim(),
    contactName: body.contactName?.trim() ?? null,
    contactEmail: body.contactEmail?.toLowerCase().trim() ?? null,
    contactPhone: body.contactPhone?.trim() ?? null,
    stage: body.stage,
    tier: body.tier ?? null,
    amount: body.amount ?? null,
    amountCurrency: body.amountCurrency ?? "USD",
    demoDayAccess: body.demoDayAccess ?? false,
    recruitingAccess: body.recruitingAccess ?? false,
    cohortId: body.cohortId ?? null,
    logoUrl: body.logoUrl ?? null,
    websiteUrl: body.websiteUrl ?? null,
    notes: body.notes?.trim() ?? null,
    lastTouch: now,
    lastTouchBy: decoded.uid,
    createdAt: now,
    createdBy: decoded.uid,
  };

  await sponsorRef.set(sponsor);

  return NextResponse.json(
    { sponsor: { id: sponsorRef.id, ...sponsor } },
    { status: 201 },
  );
}
