import { NextResponse } from "next/server";

import { isAuthorizedCron } from "@/lib/cronAuth";
import { generateDriftNudges } from "@/services/agents/operatorAgent";
import { adminDb } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

/**
 * POST /api/cron/operator-drift-nudges
 *
 * Nightly drift nudge generation.
 * Per docs/specs/backend/08-operator-agent.md:
 * 1. Drift cron flags builders in yellow/red
 * 2. Operator Agent (Haiku) drafts per-builder nudges
 * 3. Nudges land in organizer's queue
 *
 * Configured in vercel.json to run nightly (e.g., 06:00 ET).
 * All drafts land in queue; nothing auto-sends.
 */
export async function POST(request: Request) {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Find all active cohorts
  const cohortsSnap = await adminDb
    .collection("cohorts")
    .where("status", "==", "active")
    .get();

  const results: Array<{
    cohortId: string;
    nudgesGenerated: number;
    success: boolean;
    error?: string;
  }> = [];

  let totalNudges = 0;
  let totalUsd = 0;

  for (const cohortDoc of cohortsSnap.docs) {
    const cohortData = cohortDoc.data() as Record<string, unknown>;
    const chapterId = cohortData["chapterId"] as string;
    const cohortId = cohortDoc.id;

    try {
      const result = await generateDriftNudges(cohortId, chapterId, "cron");

      totalNudges += result.nudges.length;
      totalUsd += result.totalCost.usd;

      results.push({
        cohortId,
        nudgesGenerated: result.nudges.length,
        success: true,
      });
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      logger.error("Cron drift nudge generation failed", {
        cohortId,
        error: errorMsg,
      });
      results.push({
        cohortId,
        nudgesGenerated: 0,
        success: false,
        error: errorMsg,
      });
    }
  }

  return NextResponse.json({
    ok: true,
    cohortsProcessed: cohortsSnap.size,
    totalNudgesGenerated: totalNudges,
    totalCostUsd: totalUsd,
    results,
  });
}

// Allow GET for Vercel cron trigger
export const GET = POST;
