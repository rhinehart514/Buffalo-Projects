import { recordIdSchema, teamValueInputSchema } from "@buffalo/schema";

import { buildJson } from "@/lib/http/response";
import { readRecordBody, recordRoute } from "@/projectRecord/http";
import { adminDb } from "@/services/firebaseAdmin";
import { writeValue } from "@/teams/tableStore";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ teamId: string }>;
}

/**
 * PUT /api/teams/:id/values { columnId, projectId, value }: a member, or
 * their agent with the team scope, writes one value in a value column; null
 * clears it. Shown as theirs, never charted, never read by a formula.
 */
export function PUT(request: Request, context: RouteContext) {
  return recordRoute(request, async (grant) => {
    const teamId = recordIdSchema.parse((await context.params).teamId);
    const input = await readRecordBody(request, teamValueInputSchema);
    return buildJson({
      value: await writeValue(adminDb, grant, teamId, input, new Date()),
    });
  });
}
