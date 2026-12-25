import type { Answer, teamsAnswerSchema } from "@buffalo/schema";

import { recordRequest } from "@/exchanges/http";
import { buildJson } from "@/lib/http/response";
import { recordRoute, readRecordBody } from "@/projectRecord/http";
import { scoutOpenFor } from "@/scout/gate";
import { adminDb } from "@/services/firebaseAdmin";
import { createTeamInputSchema } from "@/teams/contracts";
import { createTeam, readTeam, teamsOf } from "@/teams/store";
import { listTeams } from "@/teams/tableStore";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * GET /api/teams: the teams you're on, with your role on each. An agent key
 * with the team scope gets its person's teams the same way.
 */
export function GET(request: Request) {
  if ((request.headers.get("Authorization") ?? "").startsWith("Bearer bpk_")) {
    return recordRoute(request, async (grant) =>
      buildJson({ teams: await listTeams(adminDb, grant) } satisfies Answer<
        typeof teamsAnswerSchema
      >),
    );
  }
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
        team
          ? [{ ...team, role, results: role === "owner" && scoutOpenFor(uid) }]
          : [],
      ),
    });
  });
}

/** POST /api/teams { name }: a signed-in person starts a team, as its owner. */
export function POST(request: Request) {
  return recordRoute(
    request,
    async (grant) => {
      const { name } = await readRecordBody(request, createTeamInputSchema);
      return buildJson(
        {
          team: await createTeam(adminDb, grant.principalId, name, new Date()),
        },
        201,
      );
    },
    { personOnly: true },
  );
}
