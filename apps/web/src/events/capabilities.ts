import type { PublishedEvent } from "./pipeline";
import { findPublicEvent } from "./publicIndex";

export interface FindPublishedEventInput {
  readonly id: string;
}

/**
 * Resolve an already-published event by its stable public identity. The
 * capability deliberately returns the existing read projection; it does not
 * acquire, mutate, or infer source-owned event data.
 */
export function findPublishedEvent(input: unknown): PublishedEvent | null {
  if (
    typeof input !== "object" ||
    input === null ||
    typeof (input as Record<string, unknown>)["id"] !== "string"
  ) {
    return null;
  }
  const id = (input as FindPublishedEventInput).id.trim();
  return id ? findPublicEvent(id) : null;
}
