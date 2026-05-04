import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { batchGetByIds } from "@/lib/firestoreBatch";
import {
  COHORT_DRIFT_MILESTONE_QUERY_LIMIT,
  cohortStartDateOrNow,
  computeBuilderDriftLevel,
  type DriftLevel,
} from "@/services/cohortDrift";
import { adminDb } from "@/services/firebaseAdmin";

export async function POST(request: Request) {
  const authHeader = request.headers.get("authorization");
  const cronSecret = process.env["CRON_SECRET"];

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const activeCohortsSnap = await adminDb
    .collection("cohorts")
    .where("status", "==", "active")
    .get();

  const oneWeekAgo = new Date();
  oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
  const twoWeeksAgo = new Date();
  twoWeeksAgo.setDate(twoWeeksAgo.getDate() - 14);

  let processedBuilders = 0;
  let flaggedBuilders = 0;

  for (const cohortDoc of activeCohortsSnap.docs) {
    const cohortData = cohortDoc.data() as Record<string, unknown>;
    const builderIds = (cohortData["builderIds"] ?? []) as string[];

    if (builderIds.length === 0) {
      continue;
    }

    const cohortStartDate = cohortStartDateOrNow(cohortData["startDate"]);

    const builderDocs = await batchGetByIds(
      adminDb.collection("builders"),
      builderIds,
    );

    for (const builderDoc of builderDocs) {
      const builderData = builderDoc.data() as Record<string, unknown>;

      const previousDrift = builderData["driftLevel"] as DriftLevel | undefined;

      const milestonesSnap = await adminDb
        .collection("builders")
        .doc(builderDoc.id)
        .collection("milestones")
        .where("publishedAt", "!=", null)
        .orderBy("publishedAt", "desc")
        .limit(COHORT_DRIFT_MILESTONE_QUERY_LIMIT)
        .get();

      const publishedMilestones = milestonesSnap.docs.map((m) => {
        const mData = m.data() as Record<string, unknown>;
        const publishedAtField = mData["publishedAt"] as
          | { toDate?: () => Date }
          | undefined;
        return publishedAtField?.toDate?.() ?? new Date(0);
      });

      const publishedMilestoneThisWeek = publishedMilestones.some(
        (d) => d >= oneWeekAgo,
      );
      const publishedMilestoneLast2Weeks = publishedMilestones.some(
        (d) => d >= twoWeeksAgo,
      );

      const lastActiveAtField = builderData["lastActiveAt"] as
        | { toDate?: () => Date }
        | undefined;
      const lastActiveAt = lastActiveAtField?.toDate?.() ?? null;

      const evidenceSnap = await adminDb
        .collection("builders")
        .doc(builderDoc.id)
        .collection("evidenceSources")
        .where("status", "==", "connected")
        .limit(1)
        .get();

      const currentDrift = computeBuilderDriftLevel({
        nowMs: Date.now(),
        lastActiveAt,
        publishedMilestoneThisWeek,
        publishedMilestoneLast2Weeks,
        hasEvidenceSources: !evidenceSnap.empty,
        cohortStartDate,
      });

      const driftWorsened =
        (previousDrift === "green" && currentDrift !== "green") ||
        (previousDrift === "yellow" && currentDrift === "red");

      if (driftWorsened) {
        flaggedBuilders++;
      }

      await adminDb
        .collection("builders")
        .doc(builderDoc.id)
        .update({
          driftLevel: currentDrift,
          driftComputedAt: FieldValue.serverTimestamp(),
        });

      processedBuilders++;
    }
  }

  return NextResponse.json({
    success: true,
    processedCohorts: activeCohortsSnap.size,
    processedBuilders,
    flaggedBuilders,
  });
}
