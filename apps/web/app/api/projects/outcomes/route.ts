import { outcomeQuerySchema } from "@buffalo/schema";

import { buildJson } from "@/lib/http/response";
import { recordRoute } from "@/projectRecord/http";
import { readOutcomes, sharedOutcomesOpen } from "@/projectRecord/outcomeStore";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * GET /api/projects/outcomes?projectId=&stage=&group=&measure=&limit=: what
 * moved after each ship on your projects, the biggest moves first. Before and
 * after, never why.
 */
export function GET(request: Request) {
  return recordRoute(request, async (grant) => {
    const params = new URL(request.url).searchParams;
    const query = outcomeQuerySchema.parse(
      Object.fromEntries(
        ["projectId", "stage", "group", "measure", "limit"].flatMap((key) => {
          const value = params.get(key);
          return value ? [[key, value]] : [];
        }),
      ),
    );
    return buildJson({
      outcomes: await readOutcomes(adminDb, grant, query, new Date()),
      pool: sharedOutcomesOpen(),
    });
  });
}
