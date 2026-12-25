import { z } from "zod";

import { DEMAND_REPORT_PATH } from "./aggregate";
import { DemandReportSchema, type DemandReport } from "./contracts";
import { LOOKED_FOR_KINDS, OTHER_TERM } from "./lookedFor";

import { adminDb } from "@/services/firebaseAdmin";

// The public version of "Looked for, not found": listed terms only, once
// searches for one came up short on enough different days, with a rounded
// count. Built, and off until Jacob sets SEARCH_GAPS_OPEN=1: off, the route
// answers 404 and list_search_gaps is not registered.

/** The gate. Nothing sets it but Jacob. */
export function searchGapsOpen(): boolean {
  return process.env["SEARCH_GAPS_OPEN"] === "1";
}

export const SEARCH_GAPS_PATH = "/api/search-gaps";

/**
 * What a term needs before it is public. Five different days, so one
 * evening's searching is never published, and ten searches, so there is no
 * small count to show. Counts are rounded down to a ten: comparing two days'
 * lists doesn't show that one more search was made.
 */
export const PUBLIC_GAP_FLOOR = { days: 5, searches: 10 } as const;
const ROUND_TO = 10;

const count = z.number().int().min(0);

export const SearchGapsSchema = z.object({
  /** The days counted; null when no report has been written yet. */
  window: z.object({ since: z.iso.date(), until: z.iso.date() }).nullable(),
  updatedAt: z.iso.datetime().nullable(),
  gaps: z.array(
    z.object({
      kind: z
        .enum(LOOKED_FOR_KINDS)
        .describe("What was searched; any is a search across kinds"),
      term: z.string().describe("The topic's id on our fixed list"),
      label: z.string(),
      searchesAtLeast: count.describe(
        "Searches that found nothing or one or two results, rounded down to a ten. Searches, not people",
      ),
      days: count.describe("Different days with such a search"),
    }),
  ),
  floor: z.object({ days: count, searches: count }),
  note: z.string(),
});
export type SearchGaps = z.infer<typeof SearchGapsSchema>;

const NOTE =
  "Counts searches on Buffalo Projects, by people and by agents, that found nothing or only one or two results. It does not count people: one person or agent can search many times. Topics come from a fixed list; what anyone typed is never published. A topic appears once such searches came on enough different days. It says what our record was missing, not what Buffalo is missing.";

export function publicSearchGaps(report: DemandReport | null): SearchGaps {
  return {
    window: report ? { since: report.since, until: report.until } : null,
    updatedAt: report?.generatedAt ?? null,
    gaps: (report?.lookedFor ?? [])
      .flatMap(({ kind, terms }) =>
        terms
          .filter(
            ({ id, none, few, days }) =>
              id !== OTHER_TERM &&
              days >= PUBLIC_GAP_FLOOR.days &&
              none + few >= PUBLIC_GAP_FLOOR.searches,
          )
          .map(({ id, label, none, few, days }) => ({
            kind,
            term: id,
            label,
            searchesAtLeast: Math.floor((none + few) / ROUND_TO) * ROUND_TO,
            days,
          })),
      )
      // By name within a tie, so order never tells counts apart.
      .sort(
        (left, right) =>
          right.searchesAtLeast - left.searchesAtLeast ||
          left.label.localeCompare(right.label),
      ),
    floor: { ...PUBLIC_GAP_FLOOR },
    note: NOTE,
  };
}

/** The latest daily report's public part. Throws when storage can't be read. */
export async function readSearchGaps(): Promise<SearchGaps> {
  const snapshot = await adminDb.doc(DEMAND_REPORT_PATH).get();
  const report = DemandReportSchema.safeParse(snapshot.data());
  return publicSearchGaps(report.success ? report.data : null);
}

export interface SearchGapsOptions {
  readonly read: () => Promise<SearchGaps>;
}

/** What turns on list_search_gaps for a request; undefined while it's off. */
export function searchGapsOptions(): SearchGapsOptions | undefined {
  return searchGapsOpen() ? { read: readSearchGaps } : undefined;
}
