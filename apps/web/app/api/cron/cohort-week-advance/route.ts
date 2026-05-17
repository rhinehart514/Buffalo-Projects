import { NextResponse } from "next/server";

import { isAuthorizedCron } from "@/lib/cronAuth";
import { adminDb } from "@/services/firebaseAdmin";
import type { Builder, Cohort, Week } from "@/types/accelerator";
import { logger } from "@/utils/logger";

/**
 * POST /api/cron/cohort-week-advance
 *
 * Daily cron to advance builder currentWeek based on cohort startDate.
 * Runs at 06:00 UTC daily (configured in vercel.json).
 *
 * Logic:
 * - For each active cohort, calculate: ceil((now - startDate) / 7 days)
 * - Clamp to 1-5 (Week type)
 * - Update any builder whose currentWeek differs from calculated week
 */
export async function POST(request: Request) {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = Date.now();
  const weekMs = 7 * 24 * 60 * 60 * 1000;

  // Find all active cohorts
  const cohortsSnap = await adminDb
    .collection("cohorts")
    .where("status", "==", "active")
    .get();

  const results: Array<{
    cohortId: string;
    calculatedWeek: number;
    buildersAdvanced: number;
    error?: string;
  }> = [];

  for (const cohortDoc of cohortsSnap.docs) {
    const cohortId = cohortDoc.id;
    const cohortData = cohortDoc.data() as Cohort;

    try {
      // Parse startDate (Firestore Timestamp or Date)
      const startDateField = cohortData.startDate as
        | { toDate?: () => Date }
        | Date
        | undefined;
      const startDate =
        startDateField instanceof Date
          ? startDateField
          : (startDateField?.toDate?.() ?? new Date());

      // Calculate elapsed time and current week
      const elapsed = now - startDate.getTime();
      const rawWeek = Math.ceil(elapsed / weekMs);

      // Clamp to 1-5 (Week type)
      const calculatedWeek = Math.max(1, Math.min(5, rawWeek)) as Week;

      // Find builders in this cohort whose currentWeek needs updating
      const buildersSnap = await adminDb
        .collection("builders")
        .where("cohortId", "==", cohortId)
        .where("mode", "==", "cohort")
        .get();

      let advancedCount = 0;

      const batch = adminDb.batch();

      for (const builderDoc of buildersSnap.docs) {
        const builder = builderDoc.data() as Builder;

        // Skip if already at correct week
        if (builder.currentWeek === calculatedWeek) {
          continue;
        }

        batch.update(builderDoc.ref, {
          currentWeek: calculatedWeek,
        });
        advancedCount++;
      }

      if (advancedCount > 0) {
        await batch.commit();
        logger.info("Cohort week advanced", {
          cohortId,
          calculatedWeek,
          buildersAdvanced: advancedCount,
        });
      }

      results.push({
        cohortId,
        calculatedWeek,
        buildersAdvanced: advancedCount,
      });
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      logger.error("Cohort week advance failed", {
        cohortId,
        error: errorMsg,
      });
      results.push({
        cohortId,
        calculatedWeek: 0,
        buildersAdvanced: 0,
        error: errorMsg,
      });
    }
  }

  const totalAdvanced = results.reduce((sum, r) => sum + r.buildersAdvanced, 0);
  const failedCohorts = results.filter((r) => r.error).length;

  return NextResponse.json({
    ok: failedCohorts === 0,
    cohortsProcessed: results.length,
    totalBuildersAdvanced: totalAdvanced,
    failedCohorts,
    results,
  });
}

// Allow GET for Vercel cron trigger
export const GET = POST;
