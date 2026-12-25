import { z } from "zod";

// What one search came to: the kind, the listed terms it named, and whether
// it found nothing, one or two results, or more. Read by the browser that
// reports a site search and the server that counts it. The list itself is
// terms.ts, kept apart so a page loads it only for a search that missed.

/** What was searched; `any` is a search across kinds. */
export const LOOKED_FOR_KINDS = [
  "job",
  "event",
  "funding",
  "organization",
  "any",
] as const;
export type LookedForKind = (typeof LOOKED_FOR_KINDS)[number];

/** Counted when a search named nothing on the list. */
export const OTHER_TERM = "other";

/** The most terms one search is counted under. */
export const MAX_SEARCH_TERMS = 6;

export const SEARCH_MISS_ENDPOINT = "/api/search-miss";

/** Where a search was made: on the site, or by an agent over MCP. */
export const SEARCH_CHANNELS = ["site", "agent"] as const;
export type SearchChannel = (typeof SEARCH_CHANNELS)[number];

export const SEARCH_OUTCOMES = ["none", "few", "found"] as const;
export type SearchOutcome = (typeof SEARCH_OUTCOMES)[number];

/** At or below this many results a search went nearly unanswered. */
export const FEW_RESULTS = 2;

export function searchOutcome(results: number): SearchOutcome {
  return results === 0 ? "none" : results <= FEW_RESULTS ? "few" : "found";
}

/**
 * One finished search. Ids only: the server drops an id that isn't on the
 * list, so nothing here can carry what someone typed into a count.
 */
export const FinishedSearchSchema = z
  .object({
    kind: z.enum(LOOKED_FOR_KINDS),
    outcome: z.enum(SEARCH_OUTCOMES),
    /** Listed terms, on a miss only. */
    terms: z.array(z.string().max(60)).max(MAX_SEARCH_TERMS),
  })
  .strict();
export type FinishedSearch = z.infer<typeof FinishedSearchSchema>;
