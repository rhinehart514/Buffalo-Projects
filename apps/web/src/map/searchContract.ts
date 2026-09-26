// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// PUBLIC SEARCH CONTRACT
// The zod shapes shared by /api/map/search, the map UI, and the MCP tools.
// Types are inferred from these schemas; nothing restates them by hand.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { z } from "zod";

import { EmploymentTypeSchema, SECTORS, WORK_MODES } from "@/jobs/schema";

/** Values a search may require, taken from the job contract minus `unknown`. */
export const SEARCH_SECTORS = SECTORS.filter(
  (
    value,
  ): value is Exclude<
    (typeof SECTORS)[number],
    "unknown" | "multi_sector_board"
  > => value !== "unknown" && value !== "multi_sector_board",
);
export type SearchSector = (typeof SEARCH_SECTORS)[number];
export const SEARCH_WORK_MODES = WORK_MODES.filter(
  (value): value is Exclude<(typeof WORK_MODES)[number], "unknown"> =>
    value !== "unknown",
);
export type SearchWorkMode = (typeof SEARCH_WORK_MODES)[number];
export const SEARCH_EMPLOYMENT_TYPES = EmploymentTypeSchema.options.filter(
  (
    value,
  ): value is Exclude<
    (typeof EmploymentTypeSchema.options)[number],
    "unknown"
  > => value !== "unknown",
);
export type SearchEmploymentType = (typeof SEARCH_EMPLOYMENT_TYPES)[number];
export const SEARCH_GOALS = ["find", "make"] as const;
export type SearchGoal = (typeof SEARCH_GOALS)[number];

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
/** Criteria a person can remove; `role` is the query itself. */
export const REMOVABLE_CRITERIA = CRITERION_IDS.filter(
  (id): id is Exclude<CriterionId, "role"> => id !== "role",
);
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

// ━━━ Why this matched ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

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
export type CheckCriterion = (typeof CHECK_CRITERIA)[number];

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

// ━━━ Results ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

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

// ━━━ Clarifying questions ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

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

export const CLARIFICATION_IDS = Object.keys(
  CLARIFICATIONS,
) as ClarificationId[];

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

// ━━━ Interpreted filters ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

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
  noDegree: z.boolean(),
  entryLevel: z.boolean(),
  beginnerFriendly: z.boolean(),
  excluded: z.array(z.string()),
});
export type PublicSearchFilters = z.infer<typeof PublicSearchFiltersSchema>;

// ━━━ Request and response ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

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
