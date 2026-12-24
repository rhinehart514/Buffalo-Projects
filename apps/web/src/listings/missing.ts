import { z } from "zod";

import { formatBuffaloDate } from "@/time/buffaloDate";

/**
 * What we can say of a kept listing that isn't on the site now. `closed` only
 * when its source showed that; a source we couldn't read proves nothing, so
 * everything else is `unchecked`. Safe in the browser and on the server.
 */
export const missingListingSchema = z.discriminatedUnion("state", [
  z.object({
    state: z.literal("closed"),
    /** When it came down; null when only that it did is known. */
    at: z.string().nullable(),
  }),
  z.object({
    state: z.literal("unchecked"),
    /** When its source last listed it; null when that wasn't kept. */
    seenAt: z.string().nullable(),
  }),
]);
export type MissingListing = z.infer<typeof missingListingSchema>;

export const UNCHECKED = "We can’t check this right now";

const shortDay = (iso: string) =>
  formatBuffaloDate(iso, { month: "short", year: undefined });

/** "No longer listed", or that we can't tell and when it was last seen. */
export function missingWords(missing: MissingListing): string {
  if (missing.state === "closed") {
    return "No longer listed";
  }
  return missing.seenAt
    ? `${UNCHECKED}. Last seen ${shortDay(missing.seenAt)}`
    : UNCHECKED;
}
