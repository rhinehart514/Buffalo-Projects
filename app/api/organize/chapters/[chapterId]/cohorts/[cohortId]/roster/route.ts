import { NextResponse } from "next/server";

import { batchGetByIds } from "@/lib/firestoreBatch";
import { requireRole } from "@/lib/roleAuth";
import { adminDb } from "@/services/firebaseAdmin";

interface Params {
  params: Promise<{ chapterId: string; cohortId: string }>;
}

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

export async function GET(request: Request, { params }: Params) {
  const { chapterId, cohortId } = await params;
  const decoded = await requireRole(request, "organizer", { chapterId });
  if (!decoded) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const cohortSnap = await adminDb.collection("cohorts").doc(cohortId).get();
  if (!cohortSnap.exists) {
    return NextResponse.json({ error: "Cohort not found" }, { status: 404 });
  }

  const cohortData = cohortSnap.data() as Record<string, unknown>;
  if (cohortData["chapterId"] !== chapterId) {
    return NextResponse.json({ error: "Cohort not found" }, { status: 404 });
  }

  const builderIds = (cohortData["builderIds"] ?? []) as string[];

  if (builderIds.length === 0) {
    return NextResponse.json({ builders: [] });
  }

  const builderDocs = await batchGetByIds(
    adminDb.collection("builders"),
    builderIds,
  );

  const oneWeekAgo = new Date();
  oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
  const twoWeeksAgo = new Date();
  twoWeeksAgo.setDate(twoWeeksAgo.getDate() - 14);

  const builders = await Promise.all(
    builderDocs.map(async (doc) => {
      const data = doc.data() as Record<string, unknown>;

      const milestonesSnap = await adminDb
        .collection("builders")
        .doc(doc.id)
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

      const lastActiveAtField = data["lastActiveAt"] as
        | { toDate?: () => Date }
        | undefined;
      const lastActiveAt = lastActiveAtField?.toDate?.() ?? null;

      const vouchesSnap = await adminDb
        .collection("vouches")
        .where("builderId", "==", doc.id)
        .where("completedAt", "!=", null)
        .get();

      const evidenceSourcesSnap = await adminDb
        .collection("builders")
        .doc(doc.id)
        .collection("evidenceSources")
        .where("status", "==", "connected")
        .get();

      return {
        uid: doc.id,
        handle: data["handle"] ?? null,
        name: data["name"] ?? null,
        avatarUrl: data["avatarUrl"] ?? null,
        track: data["track"] ?? "builder",
        podId: data["podId"] ?? null,
        drift: computeDrift(
          lastActiveAt,
          publishedMilestoneThisWeek,
          publishedMilestoneLast2Weeks,
        ),
        lastActiveAt: lastActiveAt?.toISOString() ?? null,
        publishedMilestoneCount: publishedMilestones.length,
        vouchCount: vouchesSnap.size,
        evidenceSourceCount: evidenceSourcesSnap.size,
      };
    }),
  );

  return NextResponse.json({ builders });
}
