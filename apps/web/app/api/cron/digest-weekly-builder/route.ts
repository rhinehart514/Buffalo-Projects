import { NextResponse } from "next/server";

import { isAuthorizedCron } from "@/lib/cronAuth";
import { adminDb } from "@/services/firebaseAdmin";
import { sendDigestEmail } from "@/services/outboundNotificationService";
import { logger } from "@/utils/logger";

/**
 * POST /api/cron/digest-weekly-builder
 * Runs Friday 17:00 ET. Sends weekly digest to active builders.
 *
 * Content includes:
 * - Views on project page this week
 * - New vouches received
 * - Pod momentum (if in cohort)
 * - Drift status
 */
export async function POST(request: Request) {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const stats = { processed: 0, sent: 0, skipped: 0, failed: 0 };

  try {
    // Get active builders with weekly digest enabled
    const buildersSnap = await adminDb
      .collection("builders")
      .where("status", "in", ["active", undefined])
      .limit(500) // Process in batches
      .get();

    for (const doc of buildersSnap.docs) {
      stats.processed++;
      const builder = doc.data();
      const builderId = doc.id;

      // Skip if no email
      if (!builder["email"]) {
        stats.skipped++;
        continue;
      }

      // Get view count for this week
      const weekAgo = new Date();
      weekAgo.setDate(weekAgo.getDate() - 7);

      const viewsSnap = await adminDb
        .collection("pageViews")
        .where("builderId", "==", builderId)
        .where("viewedAt", ">=", weekAgo)
        .count()
        .get();
      const viewCount = viewsSnap.data().count;

      // Get new vouches
      const vouchesSnap = await adminDb
        .collection("vouches")
        .where("builderId", "==", builderId)
        .where("completedAt", ">=", weekAgo)
        .count()
        .get();
      const vouchCount = vouchesSnap.data().count;

      // Skip if nothing to report
      if (viewCount === 0 && vouchCount === 0) {
        stats.skipped++;
        continue;
      }

      try {
        const result = await sendDigestEmail(
          builderId,
          "digest.weeklyBuilder",
          {
            builderName: builder["name"] || "Builder",
            viewCount,
            vouchCount,
            profileUrl: `https://buffaloprojects.com/b/${builder["handle"]}`,
            weekOf: new Date().toISOString().split("T")[0],
          },
        );

        if (result.queued > 0) {
          stats.sent++;
        } else {
          stats.skipped++;
        }
      } catch (err) {
        logger.error("builder digest send failed", { builderId, error: err });
        stats.failed++;
      }
    }

    return NextResponse.json({ ok: true, stats });
  } catch (err) {
    logger.error("builder digest cron failed", err);
    return NextResponse.json(
      { error: "Digest cron failed", code: "DIGEST_CRON_FAILED" },
      { status: 500 },
    );
  }
}

export const GET = POST;
