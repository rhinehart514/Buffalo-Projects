import {
  type Answer,
  type planAnswerSchema,
  RECORD_LIMITS,
} from "@buffalo/schema";
import { z } from "zod";

import { readWants } from "@/builders/wantsStore";
import { buildJson } from "@/lib/http/response";
import { RecordRuleBroken } from "@/projectRecord/core";
import { readRecordBody, recordRoute } from "@/projectRecord/http";
import { planStart } from "@/projectRecord/read/start";
import { projectsOf } from "@/projectRecord/store";
import { teamOfProjects } from "@/projectRecord/teamLinksStore";
import { adminDb } from "@/services/firebaseAdmin";
import { listTeams, teamLink } from "@/teams/tableStore";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const trimmed = (max: number) => z.string().trim().min(1).max(max);

const candidateSchema = z
  .object({
    clientId: trimmed(RECORD_LIMITS.clientId),
    name: trimmed(RECORD_LIMITS.nameLength),
    line: z.string().trim().max(RECORD_LIMITS.lineLength).optional(),
    repo: trimmed(500).optional(),
    site: trimmed(500).optional(),
    /** When the repo was last pushed, as the agent read it. Ordering only. */
    pushedAt: z.iso.datetime({ offset: true }).optional(),
  })
  .strict();

const planBodySchema = z
  .object({ candidates: z.array(candidateSchema).max(30).default([]) })
  .strict();

/** Site and repo reads run a few at a time, so thirty stay inside a call. */
const AT_ONCE = 6;

async function eachLimited<T, R>(
  items: readonly T[],
  run: (item: T) => Promise<R>,
): Promise<R[]> {
  const out: R[] = [];
  const queue = items.map((item, index) => ({ item, index }));
  const worker = async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      out[next.index] = await run(next.item);
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, worker));
  return out;
}

/**
 * POST /api/projects/plan { candidates: [{ clientId, name, line?, repo?,
 * site?, pushedAt? }] }: what a start would do with each, decided by the
 * same rule buffalo.start uses, plus the person's own projects, teams and
 * wants. Writes nothing. A source on someone else's project is "taken",
 * never whose.
 */
export function POST(request: Request) {
  return recordRoute(request, async (grant) => {
    if (grant.scopes !== "person" && !grant.scopes.includes("read")) {
      throw new RecordRuleBroken("forbidden", "This key cannot read");
    }
    const { candidates } = await readRecordBody(request, planBodySchema);
    const uid = grant.principalId;
    const [planned, all, teams, wants] = await Promise.all([
      eachLimited(candidates, async (candidate) => {
        const plan = await planStart(adminDb, grant, candidate);
        return {
          ...candidate,
          status: plan.status,
          projectId:
            plan.status === "yours" ? (plan.project?.id ?? null) : null,
          note:
            plan.status === "invalid" || plan.status === "taken"
              ? plan.note
              : plan.status === "yours"
                ? plan.project
                  ? `Already your person's project ${plan.project.name}`
                  : "Already one of your person's projects, outside this key's reach"
                : "Not on Buffalo Projects yet",
        };
      }),
      projectsOf(adminDb, uid),
      listTeams(adminDb, grant).catch(() => []),
      readWants(adminDb, uid),
    ]);
    const own = all.filter(
      (project) =>
        project.members[uid] === "owner" &&
        (grant.projectIds === null || grant.projectIds.includes(project.id)),
    );
    const inTeam = await teamOfProjects(
      adminDb,
      own.map((project) => project.id),
    );
    const names = new Map(teams.map((team) => [team.id, team.name]));
    const plan = {
      candidates: planned,
      projects: own.map((project) => {
        const teamId = inTeam.get(project.id);
        return {
          id: project.id,
          name: project.name,
          team: teamId ? { id: teamId, name: names.get(teamId) ?? null } : null,
        };
      }),
      teams: teams.map((team) => ({
        id: team.id,
        name: team.name,
        role: team.role,
        link: teamLink(team.id),
      })),
      wants,
    };
    return buildJson(plan satisfies Answer<typeof planAnswerSchema>);
  });
}
