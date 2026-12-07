import { buildJson } from "@/lib/http/response";
import { recordRoute } from "@/projectRecord/http";
import { readToday } from "@/projectRecord/today";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/projects/today: the portfolio, others' recent work and decisions, in one read. */
export function GET(request: Request) {
  return recordRoute(request, async (grant) =>
    buildJson(await readToday(adminDb, grant, new Date())),
  );
}
