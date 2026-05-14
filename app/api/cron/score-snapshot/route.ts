import { NextResponse } from "next/server";

import {
  listActiveBuilders,
  updateBuilderScores,
} from "@/services/acceleratorService";
import { getMilestones } from "@/services/milestoneService";
import { getProjects } from "@/services/projectService";
import { computeScores } from "@/services/scoring";
import { getWorkEntries } from "@/services/workEntryService";
import { getVouchesForBuilder } from "@/services/acceleratorService";
import { logger } from "@/utils/logger";

// Vercel cron secret for authentication
const CRON_SECRET = process.env.CRON_SECRET;

/**
 * POST /api/cron/score-snapshot
 * Daily cron job to compute and persist scores for all active builders.
 * Ensures historical data for decay/delta tracking.
 */
export async function POST(request: Request) {
  // Verify cron secret
  const authHeader = request.headers.get("authorization");
  if (CRON_SECRET && authHeader !== `Bearer ${CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const startTime = Date.now();
  let processed = 0;
  let failed = 0;

  try {
    const builders = await listActiveBuilders();
    logger.info(`Score snapshot: processing ${builders.length} active builders`);

    // Process in batches of 10 for efficiency
    const BATCH_SIZE = 10;
    for (let i = 0; i < builders.length; i += BATCH_SIZE) {
      const batch = builders.slice(i, i + BATCH_SIZE);

      await Promise.all(
        batch.map(async (builder) => {
          try {
            const [projects, milestones, vouches, workEntries] =
              await Promise.all([
                getProjects(builder.uid),
                getMilestones(builder.uid),
                getVouchesForBuilder(builder.uid),
                getWorkEntries(builder.uid, { limit: 200 }),
              ]);

            const result = computeScores({
              builder,
              projects,
              milestones,
              vouches,
              workEntries,
            });

            await updateBuilderScores(builder.uid, result.scores);
            processed++;
          } catch (err) {
            logger.error(`Score snapshot failed for ${builder.uid}:`, err);
            failed++;
          }
        }),
      );
    }

    const duration = Date.now() - startTime;
    logger.info(
      `Score snapshot complete: ${processed} processed, ${failed} failed in ${duration}ms`,
    );

    return NextResponse.json({
      success: true,
      processed,
      failed,
      durationMs: duration,
    });
  } catch (err) {
    logger.error("Score snapshot cron failed:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

// Also support GET for manual testing (still requires auth)
export async function GET(request: Request) {
  return POST(request);
}
