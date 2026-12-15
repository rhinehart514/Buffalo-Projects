import type { TeamMember } from "./contracts";

import { RecordRuleBroken, type ActorGrant } from "@/projectRecord/core";

/**
 * What someone does with a team. Reading its table and writing a value
 * column are a member's ordinary work, and an agent's with the `team` scope.
 * Saving a grouping is a member's. Defining columns, membership, the join
 * link, renaming and deleting are an owner's, and never a key's.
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
    // A key limited to some projects reaches no team: a team is all of them.
    if (grant.projectIds !== null) {
      throw new RecordRuleBroken(
        "forbidden",
        "A key limited to some projects cannot read a team",
      );
    }
    if (!AGENT_ACTIONS.has(action)) {
      throw new RecordRuleBroken(
        "forbidden",
        "Only a signed-in person changes a team or who is on it",
      );
    }
  }
  if (member.role !== "owner" && !MEMBER_ACTIONS.has(action)) {
    throw new RecordRuleBroken("forbidden", "Only a team owner can do this");
  }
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
