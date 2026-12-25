import { recordIdSchema } from "@buffalo/schema";

import { buildJson } from "@/lib/http/response";
import { recordRoute } from "@/projectRecord/http";
import { scoutOpen } from "@/scout/gate";
import { teamResultsCsv } from "@/scout/teamResults";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/teams/:id/results: what its projects asked for and what came back, as a CSV for its owner. */
export function GET(
  request: Request,
  context: { params: Promise<{ teamId: string }> },
) {
  if (!scoutOpen()) {
    return buildJson({ error: "Not found" }, 404);
  }
  return recordRoute(
    request,
    async (grant) => {
      const teamId = recordIdSchema.parse((await context.params).teamId);
      return new Response(
        await teamResultsCsv(adminDb, grant, teamId, new Date()),
        {
          headers: {
            "Content-Type": "text/csv; charset=utf-8",
            "Content-Disposition": 'attachment; filename="team-results.csv"',
            "Cache-Control": "private, no-store",
          },
        },
      );
    },
    { personOnly: true },
  );
}
