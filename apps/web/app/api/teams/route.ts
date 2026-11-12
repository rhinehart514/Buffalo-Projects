import { recordRequest } from "@/exchanges/http";
import { readBuildBody } from "@/lib/http/body";
import { buildJson } from "@/lib/http/response";
import { createTeamInputSchema } from "@/teams/contracts";
import { createTeam, readTeam, teamsOf } from "@/teams/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/teams: the teams you're on, with your role on each. */
export function GET(request: Request) {
  return recordRequest(request, async (uid) => {
    const memberships = await teamsOf(uid);
    const teams = await Promise.all(
      memberships.map(async (member) => ({
        team: await readTeam(member.teamId),
        role: member.role,
      })),
    );
    return buildJson({
      teams: teams.flatMap(({ team, role }) =>
        team ? [{ ...team, role }] : [],
      ),
    });
  });
}

/** POST /api/teams: start a team; you're its owner. */
export function POST(request: Request) {
  return recordRequest(request, async (uid) => {
    const input = await readBuildBody(request, createTeamInputSchema);
    return buildJson({ team: await createTeam(uid, input.name) }, 201);
  });
}
