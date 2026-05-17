import { NextResponse } from "next/server";

import { isAuthorizedCron } from "@/lib/cronAuth";
import { batchGetByIds } from "@/lib/firestoreBatch";
import {
  COHORT_DRIFT_MILESTONE_QUERY_LIMIT,
  cohortStartDateOrNow,
  computeBuilderDriftLevel,
} from "@/services/cohortDrift";
import { adminDb } from "@/services/firebaseAdmin";
import { sendDigestEmail } from "@/services/outboundNotificationService";
import { logger } from "@/utils/logger";

/**
 * POST /api/cron/digest-weekly-organizer
 * Runs Monday 07:00 ET. Sends weekly digest to chapter organizers.
 *
 * Content includes:
 * - Drift summary for active cohorts
 * - Comms queue status
 * - Pending sponsor follow-ups
 * - Key upcoming events
 */
export async function POST(request: Request) {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const stats = { processed: 0, sent: 0, skipped: 0, failed: 0 };

  try {
    // Get active chapters
    const chaptersSnap = await adminDb
      .collection("chapters")
      .where("status", "==", "active")
      .get();

    for (const chapterDoc of chaptersSnap.docs) {
      const chapter = chapterDoc.data();
      const chapterId = chapterDoc.id;

      // Process each organizer
      for (const organizerUid of (chapter["organizerUids"] as string[]) || []) {
        stats.processed++;

        // Get active cohort stats
        const cohortsSnap = await adminDb
          .collection("cohorts")
          .where("chapterId", "==", chapterId)
          .where("status", "==", "active")
          .get();

        let totalBuilders = 0;
        let driftingBuilders = 0;
        let pendingComms = 0;

        const oneWeekAgo = new Date();
        oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
        const twoWeeksAgo = new Date();
        twoWeeksAgo.setDate(twoWeeksAgo.getDate() - 14);

        for (const cohortDoc of cohortsSnap.docs) {
          const cohortData = cohortDoc.data() as Record<string, unknown>;
          const cohortId = cohortDoc.id;
          const builderIds = (cohortData["builderIds"] ?? []) as string[];

          totalBuilders += builderIds.length;

          if (builderIds.length === 0) {
            continue;
          }

          const cohortStartDate = cohortStartDateOrNow(cohortData["startDate"]);
          const builderDocs = await batchGetByIds(
            adminDb.collection("builders"),
            builderIds,
          );

          for (const doc of builderDocs) {
            const data = doc.data() as Record<string, unknown>;

            const milestonesSnap = await adminDb
              .collection("builders")
              .doc(doc.id)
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

            const lastActiveAtField = data["lastActiveAt"] as
              | { toDate?: () => Date }
              | undefined;
            const lastActiveAt = lastActiveAtField?.toDate?.() ?? null;

            const evidenceSnap = await adminDb
              .collection("builders")
              .doc(doc.id)
              .collection("evidenceSources")
              .where("status", "==", "connected")
              .limit(1)
              .get();

            const level = computeBuilderDriftLevel({
              nowMs: Date.now(),
              lastActiveAt,
              publishedMilestoneThisWeek,
              publishedMilestoneLast2Weeks,
              hasEvidenceSources: !evidenceSnap.empty,
              cohortStartDate,
            });

            if (level === "yellow" || level === "red") {
              driftingBuilders++;
            }
          }

          const commsSnap = await adminDb
            .collection("cohorts")
            .doc(cohortId)
            .collection("comms")
            .where("status", "==", "pending")
            .count()
            .get();
          pendingComms += commsSnap.data().count;
        }

        // Get pending sponsor follow-ups
        const sponsorsSnap = await adminDb
          .collection("chapters")
          .doc(chapterId)
          .collection("sponsors")
          .where("stage", "in", ["prospect", "meeting"])
          .count()
          .get();
        const pendingSponsors = sponsorsSnap.data().count;

        // Get upcoming sessions this week
        const weekFromNow = new Date();
        weekFromNow.setDate(weekFromNow.getDate() + 7);
        const sessionsSnap = await adminDb
          .collectionGroup("sessions")
          .where("scheduledAt", ">=", new Date())
          .where("scheduledAt", "<=", weekFromNow)
          .limit(5)
          .get();
        const upcomingSessions = sessionsSnap.docs.map((d) => {
          const data = d.data();
          return {
            title: data["title"] as string,
            type: data["type"] as string,
            scheduledAt: data["scheduledAt"] as unknown,
          };
        });

        try {
          const result = await sendDigestEmail(
            organizerUid,
            "digest.weeklyOrganizer",
            {
              chapterName: chapter["name"],
              totalBuilders,
              driftingBuilders,
              driftRate:
                totalBuilders > 0
                  ? Math.round((driftingBuilders / totalBuilders) * 100)
                  : 0,
              pendingComms,
              pendingSponsors,
              upcomingSessions,
              dashboardUrl: `https://buffaloprojects.com/organize/${chapterId}`,
              weekOf: new Date().toISOString().split("T")[0],
            },
          );

          if (result.queued > 0) {
            stats.sent++;
          } else {
            stats.skipped++;
          }
        } catch (err) {
          logger.error("organizer digest send failed", {
            organizerUid,
            error: err,
          });
          stats.failed++;
        }
      }
    }

    return NextResponse.json({ ok: true, stats });
  } catch (err) {
    logger.error("organizer digest cron failed", err);
    return NextResponse.json(
      { error: "Digest cron failed", code: "DIGEST_CRON_FAILED" },
      { status: 500 },
    );
  }
}

export const GET = POST;
