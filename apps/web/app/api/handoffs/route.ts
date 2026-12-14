import { buildJson } from "@/lib/http/response";
import { readWaiting } from "@/projectRecord/handoffStore";
import { recordRoute } from "@/projectRecord/http";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * GET /api/handoffs: what waits on the caller, oldest first, with counts per
 * project, and the open handoffs it asked for.
 */
export function GET(request: Request) {
  return recordRoute(request, async (grant) =>
    buildJson(await readWaiting(adminDb, grant)),
  );
}
