import { recordIdSchema, teamGroupingInputSchema } from "@buffalo/schema";

import { buildJson } from "@/lib/http/response";
import { readRecordBody, recordRoute } from "@/projectRecord/http";
import { adminDb } from "@/services/firebaseAdmin";
import { removeGrouping, saveGrouping } from "@/teams/tableStore";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ teamId: string }>;
}

/** POST /api/teams/:id/groupings { name, filter?, sort?, groupBy? }: a member saves a view. */
export function POST(request: Request, context: RouteContext) {
  return recordRoute(
    request,
    async (grant) => {
      const teamId = recordIdSchema.parse((await context.params).teamId);
      const input = await readRecordBody(request, teamGroupingInputSchema);
      return buildJson(
        { grouping: await saveGrouping(adminDb, grant, teamId, input) },
        201,
      );
    },
    { personOnly: true },
  );
}

/** DELETE /api/teams/:id/groupings?id=: a member removes a saved view. */
export function DELETE(request: Request, context: RouteContext) {
  return recordRoute(
    request,
    async (grant) => {
      const teamId = recordIdSchema.parse((await context.params).teamId);
      const groupingId = recordIdSchema.parse(
        new URL(request.url).searchParams.get("id"),
      );
      await removeGrouping(adminDb, grant, teamId, groupingId);
      return buildJson({ removed: true });
    },
    { personOnly: true },
  );
}
