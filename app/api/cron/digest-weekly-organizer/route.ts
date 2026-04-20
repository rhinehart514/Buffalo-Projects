import { NextResponse } from "next/server";

import { isAuthorizedCron } from "@/lib/cronAuth";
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

        for (const cohortDoc of cohortsSnap.docs) {
          const cohortId = cohortDoc.id;

          // Count builders
          const buildersSnap = await adminDb
            .collection("builders")
            .where("cohortId", "==", cohortId)
            .where("status", "==", "active")
            .count()
            .get();
          totalBuilders += buildersSnap.data().count;

          // Count drifting (no activity in 7 days)
          const weekAgo = new Date();
          weekAgo.setDate(weekAgo.getDate() - 7);
          const driftingSnap = await adminDb
            .collection("builders")
            .where("cohortId", "==", cohortId)
            .where("status", "==", "active")
            .where("lastActiveAt", "<", weekAgo)
            .count()
            .get();
          driftingBuilders += driftingSnap.data().count;

          // Count pending comms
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
