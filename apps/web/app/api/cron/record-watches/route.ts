import { cronAuthorized } from "@/lib/http/cronAuth";
import { buildJson } from "@/lib/http/response";
import { installLoopFollowUps } from "@/projectRecord/afterClose";
import { runDueWatches } from "@/projectRecord/watchStore";
import { adminDb } from "@/services/firebaseAdmin";

installLoopFollowUps();

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 240;

/**
 * GET /api/cron/record-watches: rerun every watched check that's due. Each
 * watch runs once a night however often this is called; opening a project
 * catches up on a night this missed.
 */
export async function GET(request: Request) {
  if (!cronAuthorized(request)) {
    return buildJson({ error: "Unauthorized" }, 401);
  }
  return buildJson(await runDueWatches(adminDb, new Date(), { limit: 200 }));
}
