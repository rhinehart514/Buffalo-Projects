import { z } from "zod";

import { LOOKED_FOR_KINDS } from "./lookedFor";
import { DEMAND_INTENTS } from "./taxonomy";

import {
  SEARCH_EMPLOYMENT_TYPES,
  SEARCH_GOALS,
  SEARCH_SECTORS,
  SEARCH_WORK_MODES,
} from "@/queries/searchVocabulary";
import {
  PublicMapLayerSchema,
  PublicSearchModeSchema,
} from "@/search/searchContract";

export const MAX_TERMS = 8;
export const MAX_LOCATIONS = 2;
export const MAX_ZERO_RESULT_TEXT = 80;

const layer = PublicMapLayerSchema;

export const SearchDemandSignalSchema = z.object({
  day: z.iso.date(),
  mode: PublicSearchModeSchema,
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
  /**
   * Where the search came from. Every search is an `ask` now; `filter` was
   * the map's type-to-filter box, retired 2026-12-11 and kept on stored
   * records. Records before 2026-10-19 are all `ask`.
   */
  surface: z.enum(["ask", "filter"]).optional(),
  /**
   * Zero-result searches only: the query lowercased with numbers, email
   * addresses, links, handles and punctuation removed (see
   * `redactSearchText`). Absent whenever the search found anything.
   */
  zeroResultText: z.string().max(MAX_ZERO_RESULT_TEXT).optional(),
});
export type SearchDemandSignal = z.infer<typeof SearchDemandSignalSchema>;

/** The typed signature of a search: what two searches share when they ask the same. */
export const DemandSignatureSchema = SearchDemandSignalSchema.omit({
  day: true,
  mode: true,
  layers: true,
  resultCount: true,
  visitorBucket: true,
  surface: true,
  zeroResultText: true,
});

export type DemandSignature = z.infer<typeof DemandSignatureSchema>;

const total = z.number().int().min(0);

/** One kind's searches over the window, and the listed terms that came up short. */
export const LookedForReportSchema = z.object({
  kind: z.enum(LOOKED_FOR_KINDS),
  /** Every search counted, made on the site and by agents. */
  site: total,
  agent: total,
  /** Searches that found nothing, and that found one or two results. */
  none: total,
  few: total,
  terms: z.array(
    z.object({
      id: z.string(),
      label: z.string(),
      none: total,
      few: total,
      /** Its misses, none and few together, by where they were made. */
      site: total,
      agent: total,
      /** Different days with a miss. */
      days: total,
    }),
  ),
});
export type LookedForReport = z.infer<typeof LookedForReportSchema>;

const intent = z.enum(DEMAND_INTENTS);

export const DemandReportSchema = z.object({
  generatedAt: z.iso.datetime(),
  since: z.iso.date(),
  until: z.iso.date(),
  searches: z.number().int(),
  shapes: z.number().int(),
  /** `jev` when Jev classified every signature it was asked about. */
  classifier: z.enum(["jev", "none"]),
  intents: z.array(
    z.object({
      intent,
      label: z.string(),
      searches: z.number().int(),
      visitors: z.number().int(),
      zeroResult: z.number().int(),
      lowResult: z.number().int(),
      medianResults: z.number(),
    }),
  ),
  /** Search signatures repeated by several visitors with few or no results. */
  gaps: z.array(
    z.object({
      intent,
      label: z.string(),
      summary: z.string(),
      shape: DemandSignatureSchema,
      searches: z.number().int(),
      visitors: z.number().int(),
      medianResults: z.number(),
      maxResults: z.number().int(),
    }),
  ),
  /** Searches by where they came from; absent on reports before 2026-10-19. */
  surfaces: z
    .object({ ask: z.number().int(), filter: z.number().int() })
    .optional(),
  /** Redacted text of searches that found nothing, most visitors first. */
  zeroResultQueries: z
    .array(
      z.object({
        text: z.string(),
        searches: z.number().int(),
        visitors: z.number().int(),
      }),
    )
    .default([]),
  /** "Looked for, not found" by kind (`lookedForStore.ts`), site and agent. */
  lookedFor: z.array(LookedForReportSchema).default([]),
});
export type DemandReport = z.infer<typeof DemandReportSchema>;
