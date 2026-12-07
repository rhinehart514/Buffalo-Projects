import { signalsQuerySchema } from "@buffalo/schema";

import { buildJson } from "@/lib/http/response";
import { recordRoute } from "@/projectRecord/http";
import { readSignals } from "@/projectRecord/signalStore";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
// A reader may wait up to 25 seconds for news; leave room to answer.
export const maxDuration = 30;

/**
 * GET /api/projects/signals?since=<cursor>&wait=<0-25>: what changed for this
 * caller after its cursor (handed work, requests and their answers, brief
 * changes, questions, work that came back). With `wait` it holds the request
 * open until something arrives. Without `since` it starts from now.
 */
export function GET(request: Request) {
  return recordRoute(request, async (grant) => {
    const params = new URL(request.url).searchParams;
    const query = signalsQuerySchema.parse({
      since: params.get("since") ?? undefined,
      wait: params.get("wait") ?? undefined,
    });
    return buildJson(
      await readSignals(
        adminDb,
        grant,
        { since: query.since, waitSeconds: query.wait },
        new Date(),
      ),
    );
  });
}
