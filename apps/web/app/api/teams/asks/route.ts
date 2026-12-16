import { teamAskSchema } from "@buffalo/schema";

import { buildJson } from "@/lib/http/response";
import { readRecordBody, recordRoute } from "@/projectRecord/http";
import { adminDb } from "@/services/firebaseAdmin";
import { askTeamChange } from "@/teams/asks";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * POST /api/teams/asks { kind: "start", name, projectIds } or
 * { kind: "join", link }: an agent with the team scope asks its person about
 * a team without naming one. start is one approval on a handoff's page;
 * join only reads the link the person gave it and returns the page where
 * they say yes. Nothing changes until the person does. put-in and column
 * name a team: POST /api/teams/:teamId/asks.
 */
export function POST(request: Request) {
  return recordRoute(request, async (grant) => {
    const ask = await readRecordBody(request, teamAskSchema);
    const reply = await askTeamChange(adminDb, grant, null, ask, new Date());
    return buildJson(reply, "join" in reply ? 200 : 201);
  });
}
