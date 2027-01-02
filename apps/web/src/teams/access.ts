import type { Firestore } from "firebase-admin/firestore";

import type { TeamMember } from "./contracts";

import {
  limitedTo,
  RecordRuleBroken,
  type ActorGrant,
} from "@/projectRecord/core";
import { teamOfProjects } from "@/projectRecord/teamLinksStore";

/**
 * What someone does with a team. Reading its table and writing a value
 * column are a member's ordinary work, and an agent's with the `team` scope;
 * a key limited to some projects sees and writes only those projects' rows, on
 * the teams they are in (`teamsReached`).
 * Saving a grouping is a member's. Defining columns, membership, the join
 * link, renaming and deleting are an owner's, and never a key's. The one way
 * in a key opens is an owner's agent making a one-use invite
 * (`inviteToTeam` in asks.ts), which puts nobody on the team by itself.
 */
export type TeamAction = "read" | "write" | "group" | "define" | "manage";

const AGENT_ACTIONS: ReadonlySet<TeamAction> = new Set(["read", "write"]);
const MEMBER_ACTIONS: ReadonlySet<TeamAction> = new Set([
  "read",
  "write",
  "group",
]);

/** The one rule for a team, decided by the person's place on it and the key's scope. */
export function authorizeTeam(
  grant: ActorGrant,
  member: Pick<TeamMember, "role"> | null,
  action: TeamAction,
): void {
  if (!member) {
    throw new RecordRuleBroken("not-found", "Team is unavailable");
  }
  if (grant.scopes !== "person") {
    if (!grant.scopes.includes("team")) {
      throw new RecordRuleBroken(
        "forbidden",
        "This key has no team scope; its person can add one",
      );
    }
    // A key limited to some projects reads the team's rows for those
    // projects only (readTeamTable) and writes values only on them.
    if (!AGENT_ACTIONS.has(action)) {
      throw new RecordRuleBroken(
        "forbidden",
        "A key doesn't change a team itself: ask your person with buffalo.team_ask to put projects in it or add a column, and only they start a team or change who is on it",
      );
    }
  }
  if (member.role !== "owner" && !MEMBER_ACTIONS.has(action)) {
    throw new RecordRuleBroken("forbidden", "Only a team owner can do this");
  }
}

/**
 * Which of these teams a caller reaches: a key limited to some projects knows
 * only the teams those projects are in, and never that its person is on
 * another.
 */
export async function teamsReached(
  db: Firestore,
  grant: ActorGrant,
  teamIds: readonly string[],
): Promise<string[]> {
  const limit = limitedTo(grant);
  if (!limit) {
    return [...teamIds];
  }
  const holding = new Set((await teamOfProjects(db, limit)).values());
  return teamIds.filter((id) => holding.has(id));
}

/** Membership is a person's act: a key, or a person acting by one, never. */
export function personOnly(grant: ActorGrant): string {
  if (grant.scopes !== "person" || grant.actor.kind !== "person") {
    throw new RecordRuleBroken(
      "forbidden",
      "Only a signed-in person changes a team or who is on it",
    );
  }
  return grant.principalId;
}
