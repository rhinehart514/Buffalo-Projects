import {
  type Answer,
  type startedAnswerSchema,
  type portfolioAnswerSchema,
  projectCreateSchema,
} from "@buffalo/schema";

import { buildJson } from "@/lib/http/response";
import { readRecordBody, recordRoute } from "@/projectRecord/http";
import { readPeople } from "@/projectRecord/people";
import { startProject } from "@/projectRecord/read/start";
import { readPortfolio } from "@/projectRecord/store";
import { teamOfProjects } from "@/projectRecord/teamLinksStore";
import { adminDb } from "@/services/firebaseAdmin";
import { readTeam, teamsOf } from "@/teams/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * GET /api/projects[?teamId=]: every project this person or key can reach,
 * with its state and the team it is in; teamId keeps that team's only.
 */
export function GET(request: Request) {
  return recordRoute(request, async (grant) => {
    const all = await readPortfolio(adminDb, grant, new Date());
    // Each project names the team it is in, when the caller is on that team.
    const [inTeam, mine] = await Promise.all([
      teamOfProjects(
        adminDb,
        all.map((row) => row.project.id),
      ),
      teamsOf(grant.principalId, adminDb),
    ]);
    const names = new Map(
      (
        await Promise.all(
          mine.map((member) => readTeam(member.teamId, adminDb)),
        )
      ).flatMap((team) => (team ? [[team.id, team.name] as const] : [])),
    );
    const only = new URL(request.url).searchParams.get("teamId");
    const projects = all
      .map((row) => {
        const teamId = inTeam.get(row.project.id);
        const name = teamId ? names.get(teamId) : undefined;
        return { ...row, team: teamId && name ? { id: teamId, name } : null };
      })
      .filter((row) => !only || row.team?.id === only);
    const people = await readPeople(
      projects.flatMap((row) => [
        ...row.project.memberIds,
        ...row.state.activeAgents.map((agent) => agent.holderId),
      ]),
    );
    const read = { projects, people };
    return buildJson(read satisfies Answer<typeof portfolioAnswerSchema>);
  });
}

/**
 * POST /api/projects { clientId?, name, line?, status?, repo?, site? }: a
 * repo or site is attached and read now. 201 when started, 200 when this
 * person already had it.
 */
export function POST(request: Request) {
  return recordRoute(request, async (grant) => {
    const input = await readRecordBody(request, projectCreateSchema);
    const started = await startProject(adminDb, grant, input, new Date());
    return buildJson(
      started satisfies Answer<typeof startedAnswerSchema>,
      started.started ? 201 : 200,
    );
  });
}
