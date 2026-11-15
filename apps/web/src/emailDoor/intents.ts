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
  account: async () => undefined,
};

export function handlerFor(intent: DoorIntent): DoorIntentHandler | null {
  return DOOR_INTENT_HANDLERS[intent.kind] ?? null;
}
