// Server-only registry: what finishing each door intent does once the person
// has opened their link and is signed in as `uid`. Modules add one line each.

import "server-only";

import type { DoorIntent } from "./contracts";

import { alertDoor } from "@/alerts/doorIntent";
import { buildSeasonDoor } from "@/buildSeason/doorIntent";
import { cohortDoor } from "@/incubator/doorIntent";
import { interestDoor } from "@/interest/doorIntent";
import { jobAskDoor } from "@/organizations/doorIntent";

export interface DoorIntentContext {
  uid: string;
  email: string;
}

/** Validate `payload` with the owning module's schema, then act. Idempotent. */
export type DoorIntentHandler = (
  payload: DoorIntent["payload"],
  context: DoorIntentContext,
) => Promise<{ said: string } | void>;

export const DOOR_INTENT_HANDLERS = {
  account: () => Promise.resolve(),
  interest: interestDoor,
  jobAsk: jobAskDoor,
  alert: alertDoor,
  cohortInterest: cohortDoor,
  buildSeason: buildSeasonDoor,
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
  ["cohortInterest", "join the cohort list"],
  ["buildSeason", "hear when it's ready"],
]);

export function phraseFor(intent: DoorIntent): string | null {
  return DOOR_INTENT_PHRASES.get(intent.kind) ?? null;
}
