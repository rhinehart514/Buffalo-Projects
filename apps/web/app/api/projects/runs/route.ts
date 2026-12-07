import { runInputSchema } from "@buffalo/schema";

import { buildJson } from "@/lib/http/response";
import { readRecordBody, recordRoute } from "@/projectRecord/http";
import { createRun, listRuns } from "@/projectRecord/store";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/projects/runs: recent skill runs on your projects, per project. */
export function GET(request: Request) {
  return recordRoute(request, async (grant) =>
    buildJson({ runs: await listRuns(adminDb, grant, new Date()) }),
  );
}

/**
 * POST /api/projects/runs { skill, runner, target, every? }: hand one skill to
 * one runner across a set of projects, once or on a schedule.
 */
export function POST(request: Request) {
  return recordRoute(request, async (grant) => {
    const input = await readRecordBody(request, runInputSchema);
    return buildJson(
      { run: await createRun(adminDb, grant, input, new Date()) },
      201,
    );
  });
}
