import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { requireRole } from "@/lib/roleAuth";
import { adminDb } from "@/services/firebaseAdmin";

interface Params {
  params: Promise<{ chapterId: string; cohortId: string }>;
}

export async function POST(request: Request, { params }: Params) {
  const { chapterId, cohortId } = await params;
  const decoded = await requireRole(request, "organizer", { chapterId });
  if (!decoded) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const cohortSnap = await adminDb.collection("cohorts").doc(cohortId).get();
  if (!cohortSnap.exists) {
    return NextResponse.json({ error: "Cohort not found" }, { status: 404 });
  }

  const data = cohortSnap.data() as Record<string, unknown>;
  if (data["chapterId"] !== chapterId) {
    return NextResponse.json({ error: "Cohort not found" }, { status: 404 });
  }

  if (data["status"] !== "upcoming") {
    return NextResponse.json(
      { error: "Only upcoming cohorts can be published" },
      { status: 400 },
    );
  }

  const builderIds = (data["builderIds"] ?? []) as string[];
  if (builderIds.length === 0) {
    return NextResponse.json(
      { error: "Cannot publish cohort with no enrolled builders" },
      { status: 400 },
    );
  }

  const startDateField = data["startDate"] as
    | { toDate?: () => Date }
    | Date
    | undefined;
  const startDate =
    startDateField instanceof Date
      ? startDateField
      : (startDateField?.toDate?.() ?? new Date(0));

  const fourteenDaysFromNow = new Date();
  fourteenDaysFromNow.setDate(fourteenDaysFromNow.getDate() + 14);

  if (startDate > fourteenDaysFromNow) {
    return NextResponse.json(
      { error: "Cannot publish cohort more than 14 days before start date" },
      { status: 400 },
    );
  }

  await adminDb.collection("cohorts").doc(cohortId).update({
    status: "active",
    publishedAt: FieldValue.serverTimestamp(),
    publishedBy: decoded.uid,
  });

  return NextResponse.json({ success: true });
}
