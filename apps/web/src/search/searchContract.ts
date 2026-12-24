// The zod shapes shared by /api/map/search, the map UI, and the MCP tools.
// Types are inferred from these schemas; nothing restates them by hand.

import { z } from "zod";

import {
  SEARCH_SECTORS,
  SEARCH_WORK_MODES,
} from "@/queries/publicJobProjectionContract";
export {
  SEARCH_EMPLOYMENT_TYPES,
  SEARCH_SECTORS,
  SEARCH_WORK_MODES,
  type SearchEmploymentType,
  type SearchSector,
  type SearchWorkMode,
} from "@/queries/publicJobProjectionContract";
import { SEARCH_GOALS } from "@/queries/searchJudgmentContract";
export {
  SEARCH_GOALS,
  type SearchGoal,
} from "@/queries/searchJudgmentContract";

export const PublicMapLayerSchema = z.enum(["job", "event", "place"]);

/** `jev` when TypeSafe's Jev interpreted the request, `local` for the parser alone. */
export const PublicSearchModeSchema = z.enum(["jev", "local"]);
export type PublicSearchMode = z.infer<typeof PublicSearchModeSchema>;

/** Every criterion a search can read from a request. */
export const CRITERION_IDS = [
  "goal",
  "type",
  "role",
  "location",
  "work-mode",
  "employment",
  "sector",
  "pay",
  "entry-level",
  "no-degree",
  "beginner",
  "exclude",
] as const;
export type CriterionId = (typeof CRITERION_IDS)[number];
/** Criteria the ranker can drop; `role` is the query itself. */
export const INTENT_REMOVABLE_CRITERIA = CRITERION_IDS.filter(
  (id): id is Exclude<CriterionId, "role"> => id !== "role",
);
/**
 * Every criterion a person can remove from a map search: the ranker's, plus
 * the date window, event topics and "free" read before it runs.
 */
export const REMOVABLE_CRITERIA = [
  ...INTENT_REMOVABLE_CRITERIA,
  "when",
  "topic",
  "free",
] as const;
export type RemovableCriterion = (typeof REMOVABLE_CRITERIA)[number];

export function isRemovableCriterion(
  criterion: PublicSearchCriterion,
): criterion is PublicSearchCriterion & { id: RemovableCriterion } {
  return (REMOVABLE_CRITERIA as readonly string[]).includes(criterion.id);
}

/** A criterion as a person reads it on its filter chip. */
export function criterionLabel(criterion: PublicSearchCriterion): string {
  return criterion.id === "location"
    ? `Near ${criterion.value}`
    : criterion.value;
}

export const PublicSearchCriterionSchema = z.object({
  /** One of `CRITERION_IDS`; kept a string so saved searches stay readable. */
  id: z.string(),
  label: z.string(),
  value: z.string(),
  strength: z.enum(["required", "preferred"]),
});
export type PublicSearchCriterion = z.infer<typeof PublicSearchCriterionSchema>;
export type PublicSearchStrength = PublicSearchCriterion["strength"];

const probability = z.number().min(0).max(1);

/** Jev's judgment of how well one result fits the request. */
export const PublicSearchRelevanceSchema = z.object({
  /** Expected rubric level scaled to 0..1 (1 = exactly what was asked). */
  score: probability,
  /** Jev's reported confidence in that level. */
  confidence: probability,
});
export type PublicSearchRelevance = z.infer<typeof PublicSearchRelevanceSchema>;

export const CHECK_CRITERIA = [
  "sector",
  "work-mode",
  "schedule",
  "no-degree",
  "entry-level",
  "pay",
  "location",
  "beginner",
  "topic",
] as const;

/**
 * Where a check's answer came from. `posting`: stated in the posting or its
 * hiring system. `classified`: a Jev classification of the posting that
 * passed its gate at ingestion. `judged`: Jev judged it for this search.
 */
export const CHECK_BASES = ["posting", "classified", "judged"] as const;
export const CHECK_STATUSES = ["met", "unmet", "unknown"] as const;

export const CriterionCheckSchema = z.object({
  criterion: z.enum(CHECK_CRITERIA),
  /** Fixed copy for the criterion, such as "No degree" or "Pay not stated". */
  label: z.string(),
  status: z.enum(CHECK_STATUSES),
  /** Null when nothing states or judged the answer. */
  basis: z.enum(CHECK_BASES).nullable(),
});
export type CriterionCheck = z.infer<typeof CriterionCheckSchema>;

const score = z.number().int().min(1).max(100);

/** A published image: an event's photo or flyer, a place's photo, a logo. */
export const SearchImageSchema = z.object({ src: z.string(), alt: z.string() });
export type SearchImage = z.infer<typeof SearchImageSchema>;

export const SearchPostingSchema = z.object({
  id: z.string(),
  title: z.string(),
  /** Buffalo Projects page for the posting. */
  detailPath: z.string(),
  /** The employer's application or listing URL. */
  sourceUrl: z.string().nullable(),
  location: z.string(),
  /** The pay text as published, or null when the posting does not say. */
  pay: z.string().nullable(),
  score,
  relevance: PublicSearchRelevanceSchema.nullable(),
  checks: z.array(CriterionCheckSchema),
});
export type SearchPosting = z.infer<typeof SearchPostingSchema>;

export const OrganizationResultSchema = z.object({
  kind: z.literal("organization"),
  /** The organization's map identity; its marker is the map result. */
  id: z.string(),
  title: z.string(),
  path: z.string().nullable(),
  location: z.string(),
  /** The organization's published logo mark. */
  logo: SearchImageSchema.nullable(),
  score,
  /** The best judged relevance among its matching postings. */
  relevance: PublicSearchRelevanceSchema.nullable(),
  /** Every current opening the organization publishes. */
  totalOpenings: z.number().int().min(0),
  /** Openings that match the search; `postings` shows the best of them. */
  matchingOpenings: z.number().int().min(0),
  postings: z.array(SearchPostingSchema),
});

const listingFields = {
  id: z.string(),
  title: z.string(),
  organization: z.string(),
  location: z.string(),
  date: z.string().nullable(),
  /** Local start, such as "Mon, Oct 5 · 7 PM"; null for places and undated events. */
  when: z.string().nullable(),
  image: SearchImageSchema.nullable(),
  detailPath: z.string().nullable(),
  score,
  relevance: PublicSearchRelevanceSchema.nullable(),
  checks: z.array(CriterionCheckSchema),
};
export const EventResultSchema = z.object({
  kind: z.literal("event"),
  ...listingFields,
});
export const PlaceResultSchema = z.object({
  kind: z.literal("place"),
  ...listingFields,
});

export const PublicSearchResultSchema = z.discriminatedUnion("kind", [
  OrganizationResultSchema,
  EventResultSchema,
  PlaceResultSchema,
]);
export type PublicSearchResult = z.infer<typeof PublicSearchResultSchema>;
export type OrganizationResult = z.infer<typeof OrganizationResultSchema>;

/**
 * The one-tap answers a person can give when Jev was unsure about a decision
 * that changes results. Each answer is applied as an explicit filter.
 */
export const ClarificationAnswersSchema = z
  .object({
    resultType: z.enum(["job", "event", "any"]).optional(),
    workMode: z.enum([...SEARCH_WORK_MODES, "any"]).optional(),
    entryLevel: z.enum(["yes", "no"]).optional(),
  })
  .strict();
export type ClarificationAnswers = z.infer<typeof ClarificationAnswersSchema>;
export type ClarificationId = keyof ClarificationAnswers;

/** Fixed copy for every question and option; nothing here is generated. */
export const CLARIFICATIONS = {
  resultType: {
    question: "Jobs or events?",
    options: { job: "Jobs", event: "Events", any: "Both" },
  },
  workMode: {
    question: "Which work style?",
    options: {
      remote: "Remote",
      hybrid: "Hybrid",
      onsite: "On site",
      any: "Any",
    },
  },
  entryLevel: {
    question: "Only entry-level roles?",
    options: { yes: "Entry-level only", no: "Any level" },
  },
} as const satisfies {
  [K in ClarificationId]-?: {
    question: string;
    options: Record<NonNullable<ClarificationAnswers[K]>, string>;
  };
};

export const ClarificationSchema = z.object({
  id: z.enum(["resultType", "workMode", "entryLevel"]),
  question: z.string(),
  options: z.array(z.object({ value: z.string(), label: z.string() })),
});
export type Clarification = z.infer<typeof ClarificationSchema>;

export function clarification(id: ClarificationId): Clarification {
  const { question, options } = CLARIFICATIONS[id];
  return {
    id,
    question,
    options: Object.entries(options).map(([value, label]) => ({
      value,
      label,
    })),
  };
}

/** Buffalo-local days, inclusive, read from words such as "this weekend". */
export const SearchWindowSchema = z.object({
  from: z.string(),
  to: z.string(),
  label: z.string(),
});

/** What the search understood, as typed filters an agent can read or reuse. */
export const PublicSearchFiltersSchema = z.object({
  goal: z.enum(SEARCH_GOALS),
  resultTypes: z.array(PublicMapLayerSchema),
  /** Words read from the request that results should mention. */
  words: z.array(z.string()),
  locations: z.array(z.string()),
  sectors: z.array(z.enum(SEARCH_SECTORS)),
  workModes: z.array(z.enum(SEARCH_WORK_MODES)),
  employmentTypes: z.array(z.string()),
  minimumAnnualPay: z.number().nullable(),
  /** Only postings that state their pay; absent when nobody asked. */
  payListed: z.boolean().optional(),
  noDegree: z.boolean(),
  entryLevel: z.boolean(),
  beginnerFriendly: z.boolean(),
  excluded: z.array(z.string()),
});
export type PublicSearchFilters = z.infer<typeof PublicSearchFiltersSchema>;

export const PublicSearchTurnSchema = z
  .object({
    query: z.string().trim().min(1).max(240),
    interpretation: z.string().trim().max(180),
  })
  .strict();
export type PublicSearchConversationTurn = z.infer<
  typeof PublicSearchTurnSchema
>;

export const PublicSearchRequestSchema = z
  .object({
    query: z.string().trim().min(1).max(240),
    layers: z
      .array(PublicMapLayerSchema)
      .min(1)
      .max(PublicMapLayerSchema.options.length)
      .transform((layers) => [...new Set(layers)])
      .default([...PublicMapLayerSchema.options]),
    limit: z
      .number()
      .int()
      .transform((limit) => Math.max(1, Math.min(limit, 200)))
      .default(100),
    history: z.array(PublicSearchTurnSchema).max(3).default([]),
    clarified: ClarificationAnswersSchema.default({}),
    /** Criteria the person removed from this search. */
    removed: z
      .array(z.enum(REMOVABLE_CRITERIA))
      .max(REMOVABLE_CRITERIA.length)
      .transform((ids) => [...new Set(ids)])
      .default([]),
  })
  .strict();
export type PublicSearchRequest = z.infer<typeof PublicSearchRequestSchema>;

export const PublicSearchResponseSchema = z.object({
  query: z.string(),
  goal: z.enum(SEARCH_GOALS),
  layers: z.array(PublicMapLayerSchema),
  mode: PublicSearchModeSchema,
  interpretation: z.string(),
  criteria: z.array(PublicSearchCriterionSchema),
  filters: PublicSearchFiltersSchema,
  /** One question when Jev was unsure about a decision that changes results. */
  clarification: ClarificationSchema.nullable(),
  results: z.array(PublicSearchResultSchema),
  /** The days event results are held to; absent when the request named none. */
  when: SearchWindowSchema.optional(),
  /** How "free" was applied to events; absent when it was not asked for. */
  free: z.string().optional(),
  /** When nothing matches: how many results each removable filter hides. */
  relaxations: z.array(
    z.object({
      id: z.enum(REMOVABLE_CRITERIA),
      label: z.string(),
      count: z.number().int().min(1),
    }),
  ),
});
export type PublicSearchResponse = z.infer<typeof PublicSearchResponseSchema>;

export const PublicSearchIntentSchema = z.object({
  query: z.string(),
  semanticQuery: z.string(),
  goal: z.enum(SEARCH_GOALS),
  requestedLayers: z.array(PublicMapLayerSchema),
  summary: z.string(),
  terms: z.array(z.string()),
  roleTerms: z.array(z.string()),
  locations: z.array(z.string()),
  sectors: z.array(z.string()),
  workModes: z.array(z.string()),
  employmentTypes: z.array(z.string()),
  excludedTerms: z.array(z.string()),
  minimumAnnualPay: z.number().nullable(),
  /** Only postings that state their pay; absent when nobody asked. */
  payListed: z.boolean().optional(),
  entryLevel: z.boolean(),
  noDegree: z.boolean(),
  beginnerFriendly: z.boolean(),
  criteria: z.array(PublicSearchCriterionSchema),
});
export type PublicSearchIntent = z.infer<typeof PublicSearchIntentSchema>;
