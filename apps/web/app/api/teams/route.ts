import { recordRequest } from "@/exchanges/http";
import { buildJson } from "@/lib/http/response";
import { readTeam, teamsOf } from "@/teams/store";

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
