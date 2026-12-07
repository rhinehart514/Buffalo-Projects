import { fanoutInputSchema } from "@buffalo/schema";

import { buildJson } from "@/lib/http/response";
import { readRecordBody, recordRoute } from "@/projectRecord/http";
import { startFanout } from "@/projectRecord/outcomeStore";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * POST /api/projects/fanout { skill | question, target, runner? }: one call
 * across many projects. Read it back as one table at /api/projects/fanout/:runId.
 */
export function POST(request: Request) {
  return recordRoute(request, async (grant) => {
    const input = await readRecordBody(request, fanoutInputSchema);
    return buildJson(
      { run: await startFanout(adminDb, grant, input, new Date()) },
      201,
    );
  });
}
