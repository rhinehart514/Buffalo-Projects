import { createHash } from "node:crypto";

import {
  MAX_TERMS,
  MAX_LOCATIONS,
  type DemandSignature,
  type SearchDemandSignal,
} from "./contracts";
import { TAXONOMY_WORDS } from "./taxonomy";

import {
  SEARCH_EMPLOYMENT_TYPES,
  SEARCH_SECTORS,
  SEARCH_WORK_MODES,
  type PublicSearchFilters,
  type PublicSearchMode,
  type PublicSearchResult,
} from "@/map/searchContract";
import type { PublicMapItem, PublicMapLayer } from "@/map/types";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SEARCH DEMAND SIGNAL
// One public search, reduced to its typed interpretation and result count.
// Never stored: the raw query, an IP address, a user agent, a cookie, or an
// account. Free-text parts (terms, places) keep only words the site itself
// publishes or the taxonomy names, so a name or an address typed into search
// cannot land in the log. The visitor bucket is 16 bits of a hash of the day,
// the connection, and the search's typed signature: it counts repeat searches
// without linking one person's different searches or days.
// Firestore: searchDemand/{autoId}, server-owned, deleted after 30 days.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const SEARCH_DEMAND_COLLECTION = "searchDemand";
export const DEMAND_RETENTION_DAYS = 30;
const PAY_STEP = 10_000;

export function demandSignature(signal: SearchDemandSignal): DemandSignature {
  const {
    day: _day,
    mode: _mode,
    layers: _layers,
    resultCount: _resultCount,
    visitorBucket: _visitorBucket,
    ...signature
  } = signal;
  return signature;
}

/** Stable key for a signature: sorted lists, fixed key order. */
export function demandSignatureKey(signature: DemandSignature): string {
  return JSON.stringify([
    signature.goal,
    [...signature.requestedLayers].sort(),
    [...signature.sectors].sort(),
    [...signature.workModes].sort(),
    [...signature.employmentTypes].sort(),
    signature.entryLevel,
    signature.noDegree,
    signature.beginnerFriendly,
    signature.payFloor,
    [...signature.terms].sort(),
    [...signature.locations].sort(),
  ]);
}

function words(value: string | null | undefined): string[] {
  return (value ?? "")
    .toLowerCase()
    .split(/[^a-z0-9]+/u)
    .filter((word) => word.length >= 3);
}

/**
 * Words the public site already shows: titles, organizations, places, facts,
 * opening titles, and skills, plus the taxonomy's own words. Long free text
 * (summaries, descriptions) is left out.
 */
export function publicVocabulary(items: readonly PublicMapItem[]): Set<string> {
  const vocabulary = new Set(TAXONOMY_WORDS.filter((word) => word.length >= 3));
  for (const item of items) {
    for (const text of [
      item.title,
      item.organization,
      item.locationLabel,
      ...item.facts,
      ...(item.openings ?? []).flatMap((opening) => [
        opening.title,
        opening.locationLabel,
        ...opening.skills,
      ]),
    ]) {
      for (const word of words(text)) {
        vocabulary.add(word);
      }
    }
  }
  return vocabulary;
}

function known<T extends string>(
  values: readonly string[],
  allowed: readonly T[],
) {
  return values.filter((value): value is T =>
    (allowed as readonly string[]).includes(value),
  );
}

/**
 * Records a search returned, counting each matching opening at an employer
 * (one result can hold dozens) and each event or place once.
 */
export function countRecords(results: readonly PublicSearchResult[]): number {
  return results.reduce(
    (total, result) =>
      total +
      (result.kind === "organization" ? result.matchingOpenings || 1 : 1),
    0,
  );
}

/**
 * Honors Global Privacy Control, Do Not Track, and the site's analytics
 * choice when the client forwards it (`x-analytics-consent: denied`).
 */
export function mayRecordDemand(headers: Headers): boolean {
  return (
    headers.get("sec-gpc") !== "1" &&
    headers.get("dnt") !== "1" &&
    headers.get("x-analytics-consent") !== "denied"
  );
}

export function demandSignal(input: {
  /** The typed filters the public search response reports it applied. */
  filters: PublicSearchFilters;
  mode: PublicSearchMode;
  layers: readonly PublicMapLayer[];
  resultCount: number;
  vocabulary: ReadonlySet<string>;
  /** Hashed with the day and signature, then truncated; never stored. */
  connection: string;
  day: string;
}): SearchDemandSignal {
  const { filters, vocabulary } = input;
  const terms = [
    ...new Set(
      filters.words.flatMap(words).filter((word) => vocabulary.has(word)),
    ),
  ].slice(0, MAX_TERMS);
  const locations = filters.locations
    .map((location) => words(location))
    .filter(
      (parts) => parts.length && parts.every((part) => vocabulary.has(part)),
    )
    .map((parts) => parts.join(" "))
    .slice(0, MAX_LOCATIONS);
  const signature: DemandSignature = {
    goal: filters.goal,
    requestedLayers: [...filters.resultTypes],
    sectors: known(filters.sectors, SEARCH_SECTORS),
    workModes: known(filters.workModes, SEARCH_WORK_MODES),
    employmentTypes: known(filters.employmentTypes, SEARCH_EMPLOYMENT_TYPES),
    entryLevel: filters.entryLevel,
    noDegree: filters.noDegree,
    beginnerFriendly: filters.beginnerFriendly,
    payFloor:
      filters.minimumAnnualPay === null
        ? null
        : Math.floor(filters.minimumAnnualPay / PAY_STEP) * PAY_STEP,
    terms,
    locations,
  };
  const visitorBucket = createHash("sha256")
    .update(`${input.day}|${input.connection}|${demandSignatureKey(signature)}`)
    .digest("hex")
    .slice(0, 4);
  return {
    day: input.day,
    mode: input.mode,
    layers: [...input.layers],
    ...signature,
    resultCount: input.resultCount,
    visitorBucket,
  };
}
