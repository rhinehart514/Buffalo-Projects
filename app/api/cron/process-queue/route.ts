import { NextResponse } from "next/server";

import { isAuthorizedCron } from "@/lib/cronAuth";
import {
  handleNormalizeJob,
  type NormalizePayload,
} from "@/services/normalizationService";
import { drainOnce, type QueueJob } from "@/services/queue";
import { logger } from "@/utils/logger";

/**
 * POST /api/cron/process-queue
 *
 * Drains pending jobs from the Firestore queue. Configured in vercel.json to
 * run every minute. Idempotent — each drain claims jobs atomically.
 *
 * Per docs/specs/backend/03-evidence-ingestion.md §Queue infrastructure.
 */
export async function POST(request: Request) {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Leave headroom under Vercel's 60s function cap.
  const deadlineMs = 50_000;

  try {
    const normalizeResult = await drainOnce(
      "evidence.normalize",
      (job) => handleNormalizeJob(job as QueueJob<NormalizePayload>),
      { maxJobs: 25, deadlineMs },
    );

    return NextResponse.json({
      ok: true,
      topics: {
        "evidence.normalize": normalizeResult,
      },
    });
  } catch (err) {
    logger.error("queue drain failed", err);
    return NextResponse.json(
      { error: "Queue drain failed", code: "QUEUE_DRAIN_FAILED" },
      { status: 500 },
    );
  }
}

// Allow GET for Vercel cron trigger (they dispatch via GET by default).
export const GET = POST;
