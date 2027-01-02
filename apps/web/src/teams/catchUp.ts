import "server-only";

import {
  recordProjectSchema,
  type HandoffCheckIn,
  type RecordChange,
  type RecordProject,
} from "@buffalo/schema";
import type { Firestore } from "firebase-admin/firestore";

import { authorizeTeam, teamsReached } from "./access";
import { membershipOf, readTeam } from "./store";

import { projectRef } from "@/projectRecord/collectionsStore";
import {
  authorize,
  RecordRuleBroken,
  type ActorGrant,
} from "@/projectRecord/core";
import { readOpenHandoffsOf } from "@/projectRecord/handoffStore";
import { readChangesAfterCheck } from "@/projectRecord/store";
import { teamLinks } from "@/projectRecord/teamLinksStore";

// A team's catch-up (docs/mcp.md, Teams): what is open between its
// people and agents, and, with `since`, everything recorded on its projects
// after it, in one read. A teammate's agent catches up on the team the way it
// does on one project, without anyone writing a status message.

const PER_PROJECT = 25;
const CAP = 100;

export interface TeamHandoff {
  readonly projectId: string;
  readonly projectName: string;
  readonly id: string;
  readonly ask: string;
  readonly state: string;
  readonly stateWords: string;
  readonly from: string;
  readonly to: string;
  readonly turn: string;
  readonly next: string;
  readonly link: string;
  readonly updatedAt: string;
  /** On a next step someone took on at a check-in: its date and due day. */
  readonly checkIn?: HandoffCheckIn;
}

export interface TeamCatchUp {
  /** Open handoffs on the team's projects, oldest move first. */
  readonly open: readonly TeamHandoff[];
  /** With since: what was recorded on the team's projects after it, oldest first. */
  readonly changes: ReadonlyArray<
    RecordChange & { projectId: string; projectName: string }
  > | null;
  /** Pass back as since. Changes from the last minute can come again: skip ids you have. */
  readonly cursor: string;
  readonly more: boolean;
}

function party(
  value:
    | { kind: "person"; id: string }
    | { kind: "agent"; label: string }
    | { kind: "outside"; name: string },
  names: Map<string, string>,
): string {
  if (value.kind === "outside") {
    return `${value.name} (outside the team)`;
  }
  return value.kind === "agent"
    ? value.label
    : (names.get(value.id) ?? "Someone");
}

/** The projects among these the caller may read, in order, from one read. */
async function readableProjects(
  db: Firestore,
  grant: ActorGrant,
  ids: readonly string[],
): Promise<RecordProject[]> {
  if (!ids.length) {
    return [];
  }
  const snaps = await db.getAll(...ids.map((id) => projectRef(db, id)));
  return snaps.flatMap((snap) => {
    if (!snap.exists) {
      return [];
    }
    const project = recordProjectSchema.parse(snap.data());
    try {
      authorize(grant, project, "read");
      return [project];
    } catch (error) {
      // A project this caller can't read (yet) is left out, not an error.
      if (error instanceof RecordRuleBroken) {
        return [];
      }
      throw error;
    }
  });
}

export async function readTeamCatchUp(
  db: Firestore,
  grant: ActorGrant,
  teamId: string,
  since: string | undefined,
  now: Date,
): Promise<TeamCatchUp> {
  const [team, member, [reached]] = await Promise.all([
    readTeam(teamId, db),
    membershipOf(db, teamId, grant.principalId),
    teamsReached(db, grant, [teamId]),
  ]);
  authorizeTeam(grant, team && reached ? member : null, "read");
  const reach = grant.scopes === "person" ? null : grant.projectIds;
  const ids = (await teamLinks(db, teamId))
    .map((link) => link.projectId)
    .filter((id) => !reach || reach.includes(id));
  const projects = await readableProjects(db, grant, ids);
  const [{ open: handoffs, people }, changed] = await Promise.all([
    readOpenHandoffsOf(db, grant, projects),
    Promise.all(
      projects.map((project) =>
        readChangesAfterCheck(db, project.id, {
          since,
          limit: PER_PROJECT,
          now,
        }),
      ),
    ),
  ]);
  const names = new Map<string, string>();
  const open: TeamHandoff[] = [];
  const changes: Array<
    RecordChange & { projectId: string; projectName: string }
  > = [];
  let cursor = null as string | null;
  let more = false;
  for (const [i, project] of projects.entries()) {
    const recorded = changed[i]!;
    // Only people who work on a project are named; a viewer is "Someone".
    for (const [uid, role] of Object.entries(project.members)) {
      if (role !== "viewer") {
        names.set(uid, people[uid]?.name ?? "Someone");
      }
    }
    for (const handoff of handoffs.get(project.id) ?? []) {
      open.push({
        projectId: project.id,
        projectName: handoff.projectName,
        id: handoff.id,
        ask: handoff.ask,
        state: handoff.state,
        stateWords: handoff.stateWords,
        from: party(handoff.from, names),
        to: party(handoff.to, names),
        turn: handoff.turn,
        next: handoff.next,
        link: handoff.link,
        updatedAt: handoff.updatedAt,
        ...(handoff.checkIn && { checkIn: handoff.checkIn }),
      });
    }
    for (const change of recorded.changes) {
      changes.push({
        ...change,
        projectId: project.id,
        projectName: project.name,
      });
    }
    // Where to pick up: the earliest point any project still has more after.
    if (recorded.more && recorded.cursor) {
      more = true;
      cursor = cursor && cursor < recorded.cursor ? cursor : recorded.cursor;
    } else if (!more && recorded.cursor) {
      cursor = cursor && cursor > recorded.cursor ? cursor : recorded.cursor;
    }
  }
  changes.sort((a, b) => a.recordedAt.localeCompare(b.recordedAt));
  open.sort((a, b) => a.updatedAt.localeCompare(b.updatedAt));
  return {
    open,
    changes: since ? changes.slice(0, CAP) : null,
    cursor: cursor ?? `${new Date(now.getTime() - 60_000).toISOString()}~0`,
    more: more || changes.length > CAP,
  };
}
