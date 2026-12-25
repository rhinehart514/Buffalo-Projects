import "server-only";

import type { HandoffCheckIn, RecordChange } from "@buffalo/schema";
import type { Firestore } from "firebase-admin/firestore";

import { authorizeTeam } from "./access";
import { membershipOf, readTeam } from "./store";

import { RecordRuleBroken, type ActorGrant } from "@/projectRecord/core";
import { listProjectHandoffs } from "@/projectRecord/handoffStore";
import { loadProject, readChanges } from "@/projectRecord/store";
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

export async function readTeamCatchUp(
  db: Firestore,
  grant: ActorGrant,
  teamId: string,
  since: string | undefined,
  now: Date,
): Promise<TeamCatchUp> {
  const [team, member] = await Promise.all([
    readTeam(teamId, db),
    membershipOf(db, teamId, grant.principalId),
  ]);
  authorizeTeam(grant, team ? member : null, "read");
  const reach = grant.scopes === "person" ? null : grant.projectIds;
  const ids = (await teamLinks(db, teamId))
    .map((link) => link.projectId)
    .filter((id) => !reach || reach.includes(id));
  const read = await Promise.all(
    ids.map(async (projectId) => {
      try {
        const [project, listed, changed] = await Promise.all([
          loadProject(db, projectId),
          listProjectHandoffs(db, grant, projectId, { openOnly: true }),
          readChanges(db, grant, projectId, {
            since,
            limit: PER_PROJECT,
            now,
          }),
        ]);
        return { projectId, projectName: project.name, listed, changed };
      } catch (error) {
        // A project this caller can't read (yet) is left out, not an error.
        if (error instanceof RecordRuleBroken) {
          return null;
        }
        throw error;
      }
    }),
  );
  const names = new Map<string, string>();
  const open: TeamHandoff[] = [];
  const changes: Array<
    RecordChange & { projectId: string; projectName: string }
  > = [];
  let cursor = null as string | null;
  let more = false;
  for (const entry of read) {
    if (!entry) {
      continue;
    }
    for (const target of entry.listed.canHandTo) {
      if (target.to.kind === "person") {
        names.set(target.to.id, target.name);
      }
    }
    const { projectName } = entry;
    for (const handoff of entry.listed.handoffs) {
      open.push({
        projectId: entry.projectId,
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
    for (const change of entry.changed.changes) {
      changes.push({ ...change, projectId: entry.projectId, projectName });
    }
    // Where to pick up: the earliest point any project still has more after.
    if (entry.changed.more && entry.changed.cursor) {
      more = true;
      cursor =
        cursor && cursor < entry.changed.cursor ? cursor : entry.changed.cursor;
    } else if (!more && entry.changed.cursor) {
      cursor =
        cursor && cursor > entry.changed.cursor ? cursor : entry.changed.cursor;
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
