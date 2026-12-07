import { fanoutSummary, recordIdSchema } from "@buffalo/schema";

import { buildJson } from "@/lib/http/response";
import { recordRoute } from "@/projectRecord/http";
import { readFanout } from "@/projectRecord/outcomeStore";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ runId: string }>;
}

/** GET /api/projects/fanout/:runId: one run as one table, failures first, with counts. */
export function GET(request: Request, context: RouteContext) {
  return recordRoute(request, async (grant) => {
    const runId = recordIdSchema.parse((await context.params).runId);
    const { run, rows } = await readFanout(adminDb, grant, runId, new Date());
    return buildJson({ run, rows, summary: fanoutSummary(rows) });
  });
}
