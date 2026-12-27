import {
  OPENING_KINDS,
  type OpeningKind,
  openingKeySchema,
} from "@/openings/contracts";

/**
 * Not saved by their opening key: events and funding keep the id their page
 * has always saved under, and a past purchase isn't something to keep. Every
 * other kind, a new one included, is. Safe in the browser and on the server.
 */
const NOT_BY_KEY = ["event", "money", "buyer"] as const;
type KeyedKind = Exclude<OpeningKind, (typeof NOT_BY_KEY)[number]>;

const isKeyed = (kind: string): kind is KeyedKind =>
  OPENING_KINDS.some((each) => each === kind) &&
  !NOT_BY_KEY.some((each) => each === kind);

export const KEYED_KINDS = OPENING_KINDS.filter(isKeyed);

/** The kind of opening a save's id is the key of; null when it is no key. */
export function openingSavedAs(id: string): KeyedKind | null {
  const kind = id.slice(0, id.indexOf(":"));
  return openingKeySchema.safeParse(id).success && isKeyed(kind) ? kind : null;
}
