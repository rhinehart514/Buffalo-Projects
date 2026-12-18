import { recordIdSchema, teamAskSchema } from "@buffalo/schema";

import { buildJson } from "@/lib/http/response";
import { readRecordBody, recordRoute } from "@/projectRecord/http";
import { adminDb } from "@/services/firebaseAdmin";
import { askTeamChange } from "@/teams/asks";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ teamId: string }>;
}

/**
 * POST /api/teams/:id/asks { kind: "put-in", projectIds } or
 * { kind: "column", column }: an agent with the team scope asks its person
 * to change the team. Each change is one approval on a handoff's page; it
 * happens only when the person says yes there. { kind: "invite", label }
 * from a team owner's agent makes a one-use invite at once and returns its
 * link; the invitee joins only by their own yes. start and join don't name a
 * team: POST /api/teams/asks.
 */
export function POST(request: Request, context: RouteContext) {
  return recordRoute(request, async (grant) => {
    const teamId = recordIdSchema.parse((await context.params).teamId);
    const ask = await readRecordBody(request, teamAskSchema);
    return buildJson(
      await askTeamChange(adminDb, grant, teamId, ask, new Date()),
      201,
    );
  });
}
