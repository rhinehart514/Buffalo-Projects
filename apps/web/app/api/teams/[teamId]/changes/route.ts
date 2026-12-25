import {
  type Answer,
  type teamChangesAnswerSchema,
  changesCursorSchema,
  recordIdSchema,
} from "@buffalo/schema";

import { buildJson } from "@/lib/http/response";
import { recordRoute } from "@/projectRecord/http";
import { adminDb } from "@/services/firebaseAdmin";
import { readTeamCatchUp } from "@/teams/catchUp";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ teamId: string }>;
}

/**
 * GET /api/teams/:id/changes[?since=]: the open handoffs on the team's
 * projects and, with since, everything recorded on them after it, with the
 * cursor to pass next time. For the team's people and their agents.
 */
export function GET(request: Request, context: RouteContext) {
  return recordRoute(request, async (grant) => {
    const teamId = recordIdSchema.parse((await context.params).teamId);
    const raw = new URL(request.url).searchParams.get("since");
    const since = raw ? changesCursorSchema.parse(raw) : undefined;
    return buildJson(
      (await readTeamCatchUp(
        adminDb,
        grant,
        teamId,
        since,
        new Date(),
      )) satisfies Answer<typeof teamChangesAnswerSchema>,
    );
  });
}
