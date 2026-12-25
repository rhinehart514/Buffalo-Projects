import { FieldValue } from "firebase-admin/firestore";
import { z } from "zod";

import {
  SEARCH_CHANNELS,
  type FinishedSearch,
  type SearchChannel,
  LOOKED_FOR_KINDS,
  OTHER_TERM,
} from "./lookedFor";
import { mayRecordDemand } from "./signal";
import { termLabel } from "./terms";

import { adminDb, isFirebaseAdminConfigured } from "@/services/firebaseAdmin";
import { todayIso } from "@/time/buffaloDate";

// Searches counted per Buffalo day, kind and channel, with the listed terms
// of those that found nothing or one or two results. A count is all there is:
// no words, address, account, time of day or id of a search, so no two
// searches can be tied together. Firestore: searchMissDays/{day_kind_channel},
// server-owned, deleted after 30 days by the daily refresh (`data:demand`).

export const SEARCH_MISS_COLLECTION = "searchMissDays";

const count = z.number().int().min(0);

export const SearchMissDaySchema = z.object({
  day: z.iso.date(),
  kind: z.enum(LOOKED_FOR_KINDS),
  channel: z.enum(SEARCH_CHANNELS),
  /** Every search that day, found or not. */
  searches: count,
  none: count.default(0),
  few: count.default(0),
  terms: z
    .record(
      z.string(),
      z.object({ none: count.default(0), few: count.default(0) }),
    )
    .default({}),
});
export type SearchMissDay = z.infer<typeof SearchMissDaySchema>;

/** One search as amounts to add to its day. */
export interface SearchMissIncrement {
  readonly day: string;
  readonly channel: SearchChannel;
  readonly search: FinishedSearch;
}

/** Only listed ids, and only for a miss; a search naming none is `other`. */
export function countedTerms({ kind, outcome, terms }: FinishedSearch) {
  if (outcome === "found") {
    return [];
  }
  const listed = [...new Set(terms)].filter((id) => termLabel(kind, id));
  return listed.length ? listed : [OTHER_TERM];
}

async function addToDay({ day, channel, search }: SearchMissIncrement) {
  const { kind, outcome } = search;
  const one = FieldValue.increment(1);
  const total = { day, kind, channel, searches: one };
  const missed = {
    [outcome]: one,
    terms: Object.fromEntries(
      countedTerms(search).map((id) => [id, { [outcome]: one }]),
    ),
  };
  await adminDb
    .collection(SEARCH_MISS_COLLECTION)
    .doc(`${day}_${kind}_${channel}`)
    .set(outcome === "found" ? total : { ...total, ...missed }, {
      merge: true,
    });
}

interface SearchCounterDependencies {
  configured: () => boolean;
  today: () => string;
  write: (increment: SearchMissIncrement) => Promise<void>;
  warn: (message: string) => void;
}

export type CountSearches = (
  request: Request,
  channel: SearchChannel,
  searches: readonly FinishedSearch[],
) => Promise<void>;

/**
 * Adds finished searches to their day. Never fails a search; the caller waits
 * at most DEMAND_BUDGET_MS (`within`), as for the map's own record.
 */
export function createSearchCounter({
  configured,
  today,
  write,
  warn,
}: SearchCounterDependencies): CountSearches {
  return async function countSearches(request, channel, searches) {
    try {
      if (
        searches.length === 0 ||
        !mayRecordDemand(request.headers) ||
        !configured()
      ) {
        return;
      }
      const day = today();
      await Promise.all(
        searches.map((search) => write({ day, channel, search })),
      );
    } catch (error) {
      warn(error instanceof Error ? error.message : "Unknown error");
    }
  };
}

export const countSearches = createSearchCounter({
  configured: isFirebaseAdminConfigured,
  today: () => todayIso(),
  write: addToDay,
  warn: (message) => console.warn(`[search-demand] not counted: ${message}`),
});
