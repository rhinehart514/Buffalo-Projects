import { NextResponse } from "next/server";

import { batchGetByIds } from "@/lib/firestoreBatch";
import { adminDb } from "@/services/firebaseAdmin";

type DriftLevel = "green" | "yellow" | "red";

function computeDrift(
  lastActiveAt: Date | null,
  publishedMilestoneThisWeek: boolean,
  publishedMilestoneLast2Weeks: boolean,
): DriftLevel {
  if (!lastActiveAt) {
    return "red";
  }

  const daysSinceActive = Math.floor(
    (Date.now() - lastActiveAt.getTime()) / (1000 * 60 * 60 * 24),
  );

  if (daysSinceActive >= 8 || !publishedMilestoneLast2Weeks) {
    return "red";
  }

  if (daysSinceActive >= 4 || !publishedMilestoneThisWeek) {
    return "yellow";
  }

  return "green";
}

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
        .limit(10)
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

      const currentDrift = computeDrift(
        lastActiveAt,
        publishedMilestoneThisWeek,
        publishedMilestoneLast2Weeks,
      );

      const driftWorsened =
        (previousDrift === "green" && currentDrift !== "green") ||
        (previousDrift === "yellow" && currentDrift === "red");

      if (driftWorsened) {
        flaggedBuilders++;
      }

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
