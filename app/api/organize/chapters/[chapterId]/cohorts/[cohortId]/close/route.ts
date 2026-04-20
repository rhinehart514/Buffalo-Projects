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

  if (data["status"] !== "active") {
    return NextResponse.json(
      { error: "Only active cohorts can be closed" },
      { status: 400 },
    );
  }

  const endDateField = data["endDate"] as
    | { toDate?: () => Date }
    | Date
    | undefined;
  const endDate =
    endDateField instanceof Date
      ? endDateField
      : (endDateField?.toDate?.() ?? new Date(0));

  if (endDate > new Date()) {
    return NextResponse.json(
      { error: "Cannot close cohort before end date" },
      { status: 400 },
    );
  }

  const builderIds = (data["builderIds"] ?? []) as string[];

  const batch = adminDb.batch();

  batch.update(adminDb.collection("cohorts").doc(cohortId), {
    status: "completed",
    closedAt: FieldValue.serverTimestamp(),
    closedBy: decoded.uid,
  });

  for (const builderId of builderIds) {
    batch.update(adminDb.collection("builders").doc(builderId), {
      mode: "alumni",
      cohortId: FieldValue.delete(),
      alumniOf: FieldValue.arrayUnion(cohortId),
      updatedAt: FieldValue.serverTimestamp(),
    });
  }

  await batch.commit();

  const milestonesSnap = await adminDb
    .collectionGroup("milestones")
    .where("cohortId", "==", cohortId)
    .where("publishedAt", "!=", null)
    .get();

  const shipCount = new Set(
    milestonesSnap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return data["builderId"] as string;
    }),
  ).size;
  const shipRate =
    builderIds.length > 0 ? (shipCount / builderIds.length) * 100 : 0;

  await adminDb
    .collection("cohorts")
    .doc(cohortId)
    .collection("outcomes")
    .doc("summary")
    .set({
      cohortId,
      shipRate: Math.round(shipRate),
      totalBuilders: builderIds.length,
      buildersWithMilestones: shipCount,
      snapshotAt: FieldValue.serverTimestamp(),
    });

  const chapterRef = adminDb.collection("chapters").doc(chapterId);
  await chapterRef.update({
    "stats.totalAlumni": FieldValue.increment(builderIds.length),
    updatedAt: FieldValue.serverTimestamp(),
  });

  return NextResponse.json({ success: true });
}
