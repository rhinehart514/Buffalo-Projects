import { buildJson } from "@/lib/http/response";
import { recordRoute } from "@/projectRecord/http";
import { readSharedOutcomes } from "@/projectRecord/outcomeStore";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * GET /api/projects/outcomes/shared: what moved for other builders' projects,
 * pooled without names. Closed until PROJECT_RECORD_SHARED_OUTCOMES is set,
 * and only for someone who shares their own.
 */
export function GET(request: Request) {
  return recordRoute(request, async (grant) =>
    buildJson(await readSharedOutcomes(adminDb, grant)),
  );
}
