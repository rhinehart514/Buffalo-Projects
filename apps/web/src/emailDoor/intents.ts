// Server-only registry: what finishing each door intent does once the person
// has opened their link and is signed in as `uid`. Modules add one line each.

import "server-only";

import type { DoorIntent } from "./contracts";

export interface DoorIntentContext {
  uid: string;
  email: string;
}

/** Validate `payload` with the owning module's schema, then act. Idempotent. */
export type DoorIntentHandler = (
  payload: unknown,
  context: DoorIntentContext,
) => Promise<{ said: string } | void>;

export const DOOR_INTENT_HANDLERS: Record<string, DoorIntentHandler> = {
  account: () => Promise.resolve(),
};

export function handlerFor(intent: DoorIntent): DoorIntentHandler | null {
  return DOOR_INTENT_HANDLERS[intent.kind] ?? null;
}

/**
 * Fixed phrases that finish "Your link to ...", one per intent kind. Never
 * built from visitor input: a stranger's words must not headline an inbox.
 * A kind with no phrase gets the plain subject.
 */
export const DOOR_INTENT_PHRASES: Record<string, string> = {};

export function phraseFor(intent: DoorIntent): string | null {
  return DOOR_INTENT_PHRASES[intent.kind] ?? null;
}
