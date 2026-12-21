// Server-only registry: what finishing each door intent does once the person
// has opened their link and is signed in as `uid`. Modules add one line each.

import "server-only";

import type { DoorIntent, DoorIntentHandler } from "./contracts";

import { alertDoor } from "@/alerts/doorIntent";
import { cohortDoor } from "@/incubator/doorIntent";
import { interestDoor } from "@/interest/doorIntent";
import { organizationClaimDoor } from "@/organizations/claimDoor";
import { jobAskDoor } from "@/organizations/doorIntent";
import { jobPostDoor } from "@/organizations/employerPost";
import { keepProjectDoor } from "@/projectRecord/keep";
import { joinOrganizationTeam } from "@/teams/store";

export const DOOR_INTENT_HANDLERS = {
  account: () => Promise.resolve(),
  interest: interestDoor,
  jobAsk: jobAskDoor,
  alert: alertDoor,
  cohortInterest: cohortDoor,
  keepProject: keepProjectDoor,
  organizationClaim: organizationClaimDoor((input) =>
    joinOrganizationTeam(input),
  ),
  jobPost: jobPostDoor((input) => joinOrganizationTeam(input)),
} satisfies Record<string, DoorIntentHandler>;

export function handlerFor(intent: DoorIntent): DoorIntentHandler | null {
  return Object.hasOwn(DOOR_INTENT_HANDLERS, intent.kind)
    ? DOOR_INTENT_HANDLERS[intent.kind as keyof typeof DOOR_INTENT_HANDLERS]
    : null;
}

/**
 * Fixed phrases that finish "Your link to ...", one per intent kind. Never
 * built from visitor input: a stranger's words must not headline an inbox.
 * A kind with no phrase gets the plain subject.
 */
const DOOR_INTENT_PHRASES = new Map([
  ["jobAsk", "ask if a role is still open"],
  ["interest", "keep this on your list"],
  ["alert", "get new matches by email"],
  ["cohortInterest", "hear about Tuesday nights"],
  ["organizationClaim", "keep your organization's page"],
  ["jobPost", "post your job"],
  ["keepProject", "keep your project"],
]);

export function phraseFor(intent: DoorIntent): string | null {
  return DOOR_INTENT_PHRASES.get(intent.kind) ?? null;
}
