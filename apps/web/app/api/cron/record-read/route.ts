import { cronAuthorized } from "@/lib/http/cronAuth";
import { buildJson } from "@/lib/http/response";
import { installLoopFollowUps } from "@/projectRecord/afterClose";
import { githubServerAuthorization } from "@/projectRecord/read/github";
import { refreshAllPublicSources } from "@/projectRecord/read/refresh";
import { adminDb } from "@/services/firebaseAdmin";

installLoopFollowUps();

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 240;

/**
 * Projects read a night. Unauthenticated GitHub allows 60 calls an hour and a
 * repository takes about eight, so without server credentials a night reads a
 * handful; the next night carries on where this one stopped.
 */
function budget(): number {
  return githubServerAuthorization() ? 300 : 6;
}

/**
 * GET /api/cron/record-read: read every project's repository and site again
 * and write only what's new. Private projects too: it is their owner's data.
 */
export async function GET(request: Request) {
  if (!cronAuthorized(request)) {
    return buildJson({ error: "Unauthorized" }, 401);
  }
  return buildJson(
    await refreshAllPublicSources(adminDb, new Date(), budget()),
  );
}
