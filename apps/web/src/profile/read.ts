import "server-only";

import type {
  CoOwnedProject,
  OwnProject,
  ProfileReadBody,
} from "./readContract";
import { needsYouFrom } from "./waitingModel";

import { listHandoffs } from "@/agentDelegation/repositoryTasks";
import { NO_BACKGROUND } from "@/background/contracts";
import { readBackground } from "@/background/store";
import { getBuilder } from "@/builders/service";
import { upcomingCallEvents } from "@/calls/events";
import type { Project } from "@/domain/projectContract";
import { responseStatus } from "@/exchanges/projectCore";
import { listIncomingResponses } from "@/exchanges/projectStore";
import { listExchanges } from "@/exchanges/store";
import { readOwnMatches } from "@/jobs/ownMatches";
import { readNoticeSetting } from "@/notices/store";
import { readPapers } from "@/papers/store";
import { listOwnedAsks } from "@/projectAsks/service";
import {
  listOwnCredits,
  listOwnedEngagements,
  listPartyEngagements,
} from "@/projectEngagements/service";
import { projectImportEnabledFor } from "@/projectImport/http";
import { workProjectIdOf } from "@/projectImport/model";
import { listChecks, readImportState } from "@/projectImport/store";
import { projectModelEnabledFor } from "@/projects/agentAccess";
import type { MatchSource } from "@/projects/matchingEvidence";
import { getCoOwnedProjects, getProjects } from "@/projects/repository";
import { readTeam, teamsOf } from "@/teams/store";
import { teamProjects } from "@/teams/view";
import { logger } from "@/utils/logger";
import { readWants } from "@/wants/store";

type Grid = Pick<ProfileReadBody, "state" | "checks" | "handoffs">;
const NO_GRID: Grid = { state: null, checks: [], handoffs: [] };

/** An extra: the Profile still loads when one of these can't be read. */
async function orElse<T>(what: string, read: Promise<T>, fallback: T) {
  try {
    return await read;
  } catch (cause) {
    logger.warn(`Profile read: could not read ${what}`, cause);
    return fallback;
  }
}

async function readGrid(uid: string): Promise<Grid> {
  // An account the Grid isn't open to has nothing from it to compose.
  if (!(await projectImportEnabledFor(uid))) {
    return NO_GRID;
  }
  const [state, checks, handoffs] = await Promise.all([
    readImportState(uid),
    listChecks(uid),
    listHandoffs(uid),
  ]);
  return { state, checks, handoffs };
}

/** Each of the person's own Work Projects, as the board merges it with the Grid. */
function ownProjects(projects: readonly Project[]): OwnProject[] {
  return projects.map((project) => ({
    id: project.id,
    title: project.title,
    description: project.description ?? "",
    privacy: project.privacy,
    liveUrl: project.projectUrl ?? null,
    lastActiveAt: project.lastActiveAt
      ? new Date(project.lastActiveAt).toISOString()
      : null,
    coOwners: project.coOwnerIds?.length ?? 0,
  }));
}

/** Everything waiting on the person: replies owed, credits to confirm, drafts to approve. */
async function readWaiting(uid: string): Promise<ProfileReadBody["waiting"]> {
  const [responses, asks, owned, party] = await Promise.all([
    listIncomingResponses(uid),
    listOwnedAsks(uid),
    listOwnedEngagements(uid),
    listPartyEngagements(uid),
  ]);
  return needsYouFrom({
    responses: responses.map((response) => ({
      id: response.id,
      projectId: response.projectId,
      responderName: response.responderName,
      subject: response.subject,
      updatedAt: response.updatedAt,
      status: responseStatus(response),
    })),
    asks,
    engagements: [...owned, ...party],
    now: new Date(),
  });
}

/**
 * What the person is making that roles can be read against: their own ideas
 * and the things they added by address, by name and their own line. Each is
 * its Work Project once one is tied to it, so a role lands on one row.
 */
function makingSources(state: Grid["state"]): MatchSource[] {
  if (!state) {
    return [];
  }
  return (state.linked ?? []).map((project) => ({
    projectId: workProjectIdOf(state, project.fullName) ?? null,
    title: project.name,
    text: [project.name, project.description],
  }));
}

/** Projects another builder keeps that the person co-owns, named for their owner. */
async function readCoOwned(uid: string): Promise<CoOwnedProject[]> {
  const projects = await getCoOwnedProjects(uid);
  const owners = await Promise.all(
    [...new Set(projects.map((project) => project.builderId))].map(
      async (id) => [id, (await getBuilder(id))?.name ?? "A builder"] as const,
    ),
  );
  const names = new Map(owners);
  return projects.map((project) => ({
    ownerId: project.builderId,
    ownerName: names.get(project.builderId) ?? "A builder",
    projectId: project.id,
    title: project.title,
    description: project.description,
    privacy: project.privacy,
    liveUrl: project.projectUrl ?? null,
  }));
}

/** The first team the person is on, and what its other members share. */
async function readTeamWork(uid: string): Promise<ProfileReadBody["team"]> {
  const [membership] = await teamsOf(uid);
  const team = membership ? await readTeam(membership.teamId) : null;
  if (!team) {
    return null;
  }
  const work = await teamProjects(team.id, uid);
  return {
    id: team.id,
    name: team.name,
    mates: work.members
      .filter((member) => member.person.uid !== uid)
      .map((member) => ({
        uid: member.person.uid,
        name: member.person.name,
        login: member.person.login || null,
        projects: member.projects,
        choices: member.choices,
        checks: member.checks,
        handoffs: member.handoffs,
      })),
  };
}

/**
 * Everything the Profile screens draw, for one person, in one read. It stores
 * nothing: each part is what its own context already holds for this owner, so
 * it can never show more than the owner could read from those directly.
 */
export async function readProfile(uid: string): Promise<ProfileReadBody> {
  const projects = await orElse("own projects", getProjects(uid), []);
  const [
    grid,
    exchanges,
    wants,
    papers,
    background,
    notices,
    team,
    coOwned,
    credits,
    waiting,
    modelEnabled,
  ] = await Promise.all([
    readGrid(uid),
    listExchanges(uid),
    readWants(uid),
    readPapers(uid),
    orElse("background", readBackground(uid), NO_BACKGROUND),
    orElse("notices", readNoticeSetting(uid), { muted: false }),
    orElse("team", readTeamWork(uid), null),
    orElse("co-owned projects", readCoOwned(uid), []),
    orElse("credits", listOwnCredits(uid), { onProjects: [], asParty: [] }),
    orElse("what waits on you", readWaiting(uid), []),
    orElse("project model access", projectModelEnabledFor(uid), false),
  ]);
  // What the person is after and what they've done choose the calls.
  const [matched, events] = await Promise.all([
    orElse(
      "roles",
      readOwnMatches(uid, {
        background,
        wants: wants.wants,
        making: makingSources(grid.state),
      }),
      { matches: [], skillMatches: [] },
    ),
    orElse(
      "calls",
      Promise.resolve(upcomingCallEvents(new Date(), wants.wants)),
      [],
    ),
  ]);
  return {
    ...grid,
    team,
    exchanges,
    wants,
    background,
    papers,
    credits,
    coOwned,
    own: ownProjects(projects),
    waiting,
    modelEnabled,
    roles: matched.matches,
    skillMatches: matched.skillMatches,
    events,
    emails: !notices.muted,
  };
}
