import { buildJson } from "@/lib/http/response";
import { readMyRules } from "@/projectRecord/handoffRulesAsks";
import { recordRoute } from "@/projectRecord/http";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * GET /api/handoff-rules: every place a signed-in person turns handoff rules
 * on (each team they own, each project they own in no team), with each
 * project's routes and suggested routes, for Settings. A person only.
 */
export function GET(request: Request) {
  return recordRoute(
    request,
    async (grant) => buildJson({ places: await readMyRules(adminDb, grant) }),
    { personOnly: true },
  );
}
