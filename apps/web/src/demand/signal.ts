import { createHash } from "node:crypto";

import { z } from "zod";

import { TAXONOMY_WORDS } from "./taxonomy";

import {
  SEARCH_EMPLOYMENT_TYPES,
  SEARCH_GOALS,
  SEARCH_SECTORS,
  SEARCH_WORK_MODES,
  type PublicSearchIntent,
  type PublicSearchMatch,
  type PublicSearchMode,
} from "@/map/publicSearch";
import type { PublicMapItem, PublicMapLayer } from "@/map/types";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SEARCH DEMAND SIGNAL
// One public search, reduced to its typed interpretation and result count.
// Never stored: the raw query, an IP address, a user agent, a cookie, or an
// account. Free-text parts (terms, places) keep only words the site itself
// publishes or the taxonomy names, so a name or an address typed into search
// cannot land in the log. The visitor bucket is 16 bits of a hash of the day,
// the connection, and the search's typed shape: it counts repeat searches
// without linking one person's different searches or days.
// Firestore: searchDemand/{autoId}, server-owned, deleted after 30 days.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const SEARCH_DEMAND_COLLECTION = "searchDemand";
export const DEMAND_RETENTION_DAYS = 30;
const MAX_TERMS = 8;
const MAX_LOCATIONS = 2;
const PAY_STEP = 10_000;

const layer = z.enum(["job", "event", "place"]);

export const SearchDemandSignalSchema = z.object({
  day: z.iso.date(),
  mode: z.enum(["jev", "local"]),
  /** Layers the search covered. */
  layers: z.array(layer),
  goal: z.enum(SEARCH_GOALS),
  requestedLayers: z.array(layer),
  sectors: z.array(z.enum(SEARCH_SECTORS)),
  workModes: z.array(z.enum(SEARCH_WORK_MODES)),
  employmentTypes: z.array(z.enum(SEARCH_EMPLOYMENT_TYPES)),
  entryLevel: z.boolean(),
  noDegree: z.boolean(),
  beginnerFriendly: z.boolean(),
  /** Minimum annual pay, rounded down to $10k. */
  payFloor: z.number().int().nullable(),
  terms: z.array(z.string()).max(MAX_TERMS),
  locations: z.array(z.string()).max(MAX_LOCATIONS),
  /** Records returned: openings, events, and places (see `countRecords`). */
  resultCount: z.number().int().min(0),
  visitorBucket: z.string().regex(/^[0-9a-f]{4}$/u),
});
export type SearchDemandSignal = z.infer<typeof SearchDemandSignalSchema>;

/** The typed shape of a search: what two searches share when they ask the same. */
export type DemandShape = Omit<
  SearchDemandSignal,
  "day" | "mode" | "layers" | "resultCount" | "visitorBucket"
>;

export function demandShape(signal: SearchDemandSignal): DemandShape {
  const {
    day: _day,
    mode: _mode,
    layers: _layers,
    resultCount: _resultCount,
    visitorBucket: _visitorBucket,
    ...shape
  } = signal;
  return shape;
}

/** Stable key for a shape: sorted lists, fixed key order. */
export function shapeKey(shape: DemandShape): string {
  return JSON.stringify([
    shape.goal,
    [...shape.requestedLayers].sort(),
    [...shape.sectors].sort(),
    [...shape.workModes].sort(),
    [...shape.employmentTypes].sort(),
    shape.entryLevel,
    shape.noDegree,
    shape.beginnerFriendly,
    shape.payFloor,
    [...shape.terms].sort(),
    [...shape.locations].sort(),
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
 * (one map result can hold dozens) and each event or place once.
 */
export function countRecords(
  matches: readonly PublicSearchMatch[],
  items: readonly PublicMapItem[],
): number {
  const openings = new Map(
    items.map((item) => [item.id, item.openings?.length ?? 0]),
  );
  return matches.reduce(
    (total, match) =>
      total + (match.matchingOpeningIds.length || openings.get(match.id) || 1),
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
  intent: PublicSearchIntent;
  mode: PublicSearchMode;
  layers: readonly PublicMapLayer[];
  resultCount: number;
  vocabulary: ReadonlySet<string>;
  /** Hashed with the day and shape, then truncated; never stored. */
  connection: string;
  day: string;
}): SearchDemandSignal {
  const { intent, vocabulary } = input;
  const terms = [
    ...new Set(
      intent.terms.flatMap(words).filter((word) => vocabulary.has(word)),
    ),
  ].slice(0, MAX_TERMS);
  const locations = intent.locations
    .map((location) => words(location))
    .filter(
      (parts) => parts.length && parts.every((part) => vocabulary.has(part)),
    )
    .map((parts) => parts.join(" "))
    .slice(0, MAX_LOCATIONS);
  const shape: DemandShape = {
    goal: intent.goal,
    requestedLayers: [...intent.requestedLayers],
    sectors: known(intent.sectors, SEARCH_SECTORS),
    workModes: known(intent.workModes, SEARCH_WORK_MODES),
    employmentTypes: known(intent.employmentTypes, SEARCH_EMPLOYMENT_TYPES),
    entryLevel: intent.entryLevel,
    noDegree: intent.noDegree,
    beginnerFriendly: intent.beginnerFriendly,
    payFloor:
      intent.minimumAnnualPay === null
        ? null
        : Math.floor(intent.minimumAnnualPay / PAY_STEP) * PAY_STEP,
    terms,
    locations,
  };
  const visitorBucket = createHash("sha256")
    .update(`${input.day}|${input.connection}|${shapeKey(shape)}`)
    .digest("hex")
    .slice(0, 4);
  return {
    day: input.day,
    mode: input.mode,
    layers: [...input.layers],
    ...shape,
    resultCount: input.resultCount,
    visitorBucket,
  };
}
