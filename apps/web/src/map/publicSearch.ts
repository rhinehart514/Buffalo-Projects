// Parsing and ranking share the public search contract.
import {
  type ClarificationAnswers,
  type CriterionId,
  type PublicSearchConversationTurn,
  type PublicSearchCriterion,
  type PublicSearchFilters,
  type PublicSearchIntent,
  type PublicSearchStrength,
  type RemovableCriterion,
  type SearchGoal,
  type SearchSector,
  type SearchWorkMode,
  SEARCH_SECTORS,
  SEARCH_WORK_MODES,
  type SearchEmploymentType,
} from "./searchContract";
import type { PublicMapItem, PublicMapLayer, PublicMapOpening } from "./types";
import { publicMapItemLayers } from "./view";

export type { PublicSearchConversationTurn };

/**
 * One retrieved result: a posting (with the organization that publishes it)
 * or an event or place. Organizations are grouped from their postings later.
 */
export interface RankedHit {
  /** Map identity: the organization, event, or place. */
  itemId: string;
  /** The matching posting of an organization; null for events and places. */
  postingId: string | null;
  /** Deterministic score, 1..100. */
  score: number;
}

const MAX_QUERY_LENGTH = 240;
const MAX_LIST_VALUES = 12;
const MAX_LIST_VALUE_LENGTH = 48;
const STOP_WORDS = new Set([
  "a",
  "about",
  "above",
  "and",
  "are",
  "around",
  "at",
  "be",
  "but",
  "can",
  "do",
  "event",
  "events",
  "for",
  "from",
  "help",
  "i",
  "in",
  "is",
  "it",
  "job",
  "jobs",
  "looking",
  "least",
  "me",
  "my",
  "near",
  "not",
  "of",
  "or",
  "over",
  "please",
  "paid",
  "pay",
  "pays",
  "paying",
  "place",
  "places",
  "role",
  "roles",
  "salary",
  "something",
  "that",
  "the",
  "them",
  "this",
  "those",
  "to",
  "want",
  "what",
  "where",
  "with",
  "without",
  "ones",
  "exclude",
  "excluding",
  "except",
  "work",
]);

const MEANINGFUL_SHORT_TERMS = new Set([
  "3d",
  "ai",
  "hr",
  "it",
  "qa",
  "ui",
  "ux",
]);

const SECTOR_TERMS: ReadonlyArray<readonly [string, readonly string[]]> = [
  ["healthcare", ["health", "healthcare", "hospital", "medical", "nursing"]],
  [
    "technology",
    ["tech", "technology", "software", "developer", "engineering"],
  ],
  ["education", ["education", "school", "teaching", "teacher", "university"]],
  [
    "public_service",
    ["government", "public service", "city", "county", "state"],
  ],
  ["arts_culture", ["art", "arts", "culture", "museum", "theatre"]],
  ["nonprofit_community", ["community", "nonprofit", "social impact"]],
  ["manufacturing", ["manufacturing", "factory", "production"]],
  [
    "construction_trades",
    ["construction", "trade", "trades", "electrician", "plumbing"],
  ],
  [
    "retail_hospitality_food",
    ["retail", "restaurant", "food", "hospitality", "hotel"],
  ],
];

/**
 * The sector words that name work rather than an employer, with how titles
 * write them. A technology company's machinist is not a software job, and a
 * "Registered Nurse" answers "nursing".
 */
const WORK_WORDS: ReadonlyMap<string, readonly string[]> = new Map([
  ["software", ["software", "developer", "programmer", "full stack", "devops"]],
  ["developer", ["developer", "software", "programmer", "full stack"]],
  ["engineering", ["engineering", "engineer"]],
  ["nursing", ["nursing", "nurse", "rn", "lpn", "cna"]],
  ["teaching", ["teaching", "teacher", "instructor"]],
  ["teacher", ["teacher", "teaching"]],
  ["electrician", ["electrician", "electrical"]],
  ["plumbing", ["plumbing", "plumber", "pipefitter"]],
  ["production", ["production", "assembler", "assembly", "machine operator"]],
]);

const EMPLOYMENT_TERMS: ReadonlyArray<readonly [string, readonly string[]]> = [
  ["part_time", ["part time", "part-time"]],
  ["full_time", ["full time", "full-time"]],
  ["internship", ["internship", "internships", "intern", "interns"]],
  ["temporary", ["temporary", "temp"]],
  ["seasonal", ["seasonal"]],
  ["contract", ["contract", "freelance"]],
  [
    "apprenticeship",
    ["apprenticeship", "apprenticeships", "apprentice", "apprentices"],
  ],
];

const SEMANTIC_EXPANSIONS = {
  design: ["designer", "ux", "ui", "graphic", "creative"],
  people: ["community", "customer", "client", "support", "service"],
  ai: ["artificial intelligence", "machine learning", "llm", "automation"],
  beginner: ["entry level", "junior", "assistant", "associate", "intern"],
  learn: ["training", "workshop", "class", "beginner", "education"],
  build: ["maker", "hackathon", "workshop", "project", "developer"],
} as const;

const ROLE_NOISE = new Set([
  "buffalo",
  "western",
  "new",
  "york",
  "remote",
  "hybrid",
  "onsite",
  "person",
  "entry",
  "entry-level",
  "level",
  "beginner",
  "full",
  "full-time",
  "part",
  "part-time",
  "time",
]);

function cleanText(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase()
    .replace(/[_/]+/g, " ")
    .replace(/[^a-z0-9$+.#-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function uniqueStrings(values: readonly string[]): string[] {
  return [
    ...new Set(
      values
        .map((value) => cleanText(value).slice(0, MAX_LIST_VALUE_LENGTH))
        .filter(Boolean),
    ),
  ].slice(0, MAX_LIST_VALUES);
}

function sanitizeSearchTerms(values: readonly string[]): string[] {
  return uniqueStrings(values).filter(
    (term) =>
      !STOP_WORDS.has(term) &&
      (term.length >= 3 || MEANINGFUL_SHORT_TERMS.has(term)),
  );
}

function semanticExpansions(term: string): readonly string[] {
  switch (term) {
    case "design":
      return SEMANTIC_EXPANSIONS.design;
    case "people":
      return SEMANTIC_EXPANSIONS.people;
    case "ai":
      return SEMANTIC_EXPANSIONS.ai;
    case "beginner":
      return SEMANTIC_EXPANSIONS.beginner;
    case "learn":
      return SEMANTIC_EXPANSIONS.learn;
    case "build":
      return SEMANTIC_EXPANSIONS.build;
    default:
      return [];
  }
}

function queryTerms(query: string): string[] {
  const tokens = cleanText(query).split(" ").filter(Boolean);
  const expanded = tokens.flatMap((term) => [
    term,
    ...semanticExpansions(term),
  ]);
  return sanitizeSearchTerms(expanded);
}

function containsSearchTerm(value: string, rawTerm: string): boolean {
  const term = cleanText(rawTerm);
  if (!term) {
    return false;
  }
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const suffix = /^[a-z0-9]{3,}$/.test(term) ? "(?:s|es|er|ers|ing|ed)?" : "";
  return new RegExp(`(?:^|\\s)${escaped}${suffix}(?:$|\\s)`).test(
    cleanText(value),
  );
}

function includesAny(value: string, terms: readonly string[]): string[] {
  return terms.filter((term) => containsSearchTerm(value, term));
}

/** Like `includesAny`, reading a word for work as titles write it. */
function rolesIn(value: string, terms: readonly string[]): string[] {
  return terms.filter(
    (term) =>
      includesAny(value, WORK_WORDS.get(cleanText(term)) ?? [term]).length > 0,
  );
}

function firstMatchingValue(
  query: string,
  entries: ReadonlyArray<readonly [string, readonly string[]]>,
): string[] {
  return entries
    .filter(([, aliases]) =>
      aliases.some((alias) => {
        const phrase = cleanText(alias).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        return new RegExp(`(?:^|\\s)${phrase}(?:$|\\s)`).test(query);
      }),
    )
    .map(([value]) => value);
}

function excludedSearchTerms(query: string): string[] {
  const matches = query.matchAll(
    /\b(?:but\s+)?(?:not|without|excluding|exclude|except)\s+(remote|hybrid|onsite|in person|part[- ]time|full[- ]time|contract|temporary|seasonal|internship|senior)\b/g,
  );
  return uniqueStrings([...matches].flatMap((match) => match[1] ?? []));
}

/** An hourly rate: "$25/hr", "$18.50 an hour", "25 per hour", "$25 hourly". */
const HOURLY_PAY =
  /(?:\$\s*(\d{1,3}(?:\.\d{1,2})?)|\b(\d{1,3}(?:\.\d{1,2})?)(?=\s*(?:dollars?\s*)?(?:\/|an?\s|per\s)))\s*(?:dollars?\s*)?(?:\/\s*|an?\s+|per\s+)?(?:hourly|hours?|hrs?|h)\b/i;
/** A yearly amount: "$50k", "$50,000", "at least 60k", "$55,000/yr". */
const ANNUAL_PAY =
  /(?:\$|at least |over |above )(\d{2,3})(?:[,.]?(\d{3})|k)\b(?:\s*(?:\/\s*|an?\s+|per\s+)(?:yr|year|annum)\b)?/i;
/** A year of full-time hours, as the jobs index annualizes posted pay. */
const HOURS_A_YEAR = 2080;

/**
 * The least pay a query asks for, as a year's pay so hourly and yearly
 * postings compare on the same scale (an hour is 2,080 a year, as
 * `annualMinimumPay` counts it), with the words it was read from. Fixed
 * rules, no model; null when the query names no pay.
 */
export function readMinimumPay(
  query: string,
): { annual: number; words: string } | null {
  const hourly = HOURLY_PAY.exec(query);
  if (hourly) {
    const rate = Number(hourly[1] ?? hourly[2]);
    return Number.isFinite(rate) && rate >= 5 && rate <= 500
      ? { annual: Math.round(rate * HOURS_A_YEAR), words: hourly[0] }
      : null;
  }
  const annual = ANNUAL_PAY.exec(query);
  if (!annual) {
    return null;
  }
  const leading = Number(annual[1]);
  const value = annual[2]
    ? Number(`${annual[1]}${annual[2]}`)
    : leading * 1_000;
  return Number.isFinite(value) && value >= 10_000 && value <= 1_000_000
    ? { annual: value, words: annual[0] }
    : null;
}

const PAY_WORDS =
  "(?:starting |base )?(?:pay|salary|salaries|wages?|compensation)(?: ranges?| rates?)?";
const LISTED_PAY = new RegExp(
  [
    `(?:(?:that|which|who) )?(?:lists?|listing|shows?|showing|states?|stating|posts?|posting|discloses?|disclosing|includes?|including|publish(?:es)?) (?:the |their |its |an? )?${PAY_WORDS}`,
    `(?:with |where )?(?:the |an? )?${PAY_WORDS} (?:is |are )?(?:listed|posted|shown|stated|disclosed|published|included)`,
    `with (?:the |an? )?${PAY_WORDS}(?= |$)(?! (?:over|above|of|at|up|under|between|from|starting|[$0-9]))`,
  ]
    .map((pattern) => `\\b${pattern}\\b`)
    .join("|"),
  "g",
);

/**
 * "jobs that list pay", "with salary posted": a wish for postings that state
 * their pay, not a word a title must hold. `rest` is the query without it.
 */
export function readListedPay(query: string): { asked: boolean; rest: string } {
  const text = cleanText(query);
  const rest = text.replace(LISTED_PAY, " ").replace(/\s+/g, " ").trim();
  return rest === text ? { asked: false, rest: query } : { asked: true, rest };
}

function parseMinimumAnnualPay(query: string): number | null {
  return readMinimumPay(query)?.annual ?? null;
}

export function formatSearchValue(value: string): string {
  return value
    .split("_")
    .map((part) => `${part.charAt(0).toUpperCase()}${part.slice(1)}`)
    .join(" ");
}

function buildCriteria(
  intent: Omit<PublicSearchIntent, "criteria">,
): PublicSearchCriterion[] {
  const criteria: PublicSearchCriterion[] = [];
  const add = (
    id: CriterionId,
    label: string,
    value: string,
    strength: PublicSearchStrength = "preferred",
  ) => criteria.push({ id, label, value, strength });

  if (intent.goal === "make") {
    add("goal", "Looking to", "Make something");
  }
  if (intent.requestedLayers.length) {
    add(
      "type",
      "Type",
      intent.requestedLayers
        .map((layer) => `${formatSearchValue(layer)}s`)
        .join(", "),
      "required",
    );
  }
  if (intent.roleTerms.length) {
    add("role", "Search", intent.roleTerms.slice(0, 3).join(", "));
  }
  if (intent.locations.length) {
    add("location", "Near", intent.locations.join(", "));
  }
  if (intent.workModes.length) {
    add(
      "work-mode",
      "Work style",
      intent.workModes.map(formatSearchValue).join(", "),
      "required",
    );
  }
  if (intent.employmentTypes.length) {
    add(
      "employment",
      "Schedule",
      intent.employmentTypes.map(formatSearchValue).join(", "),
      "required",
    );
  }
  if (intent.sectors.length) {
    add("sector", "Area", intent.sectors.map(formatSearchValue).join(", "));
  }
  if (intent.minimumAnnualPay !== null) {
    add(
      "pay",
      "Pay",
      `$${intent.minimumAnnualPay.toLocaleString("en-US")}+ disclosed`,
      "required",
    );
  } else if (intent.payListed) {
    add("pay", "Pay", "Pay listed", "required");
  }
  if (intent.entryLevel) {
    add("entry-level", "Experience", "Entry-level or open to learners");
  }
  if (intent.noDegree) {
    add("no-degree", "Education", "No degree required", "required");
  }
  if (intent.beginnerFriendly) {
    add("beginner", "Experience", "Beginners welcome");
  }
  if (intent.excludedTerms.length) {
    add("exclude", "Leave out", intent.excludedTerms.join(", "), "required");
  }
  return criteria.slice(0, 8);
}

export function buildLocalSearchIntent(rawQuery: string): PublicSearchIntent {
  const query = rawQuery.trim().slice(0, MAX_QUERY_LENGTH);
  const normalized = cleanText(query);
  const excludedTerms = excludedSearchTerms(normalized);
  const requestedLayers: PublicMapLayer[] = [
    ...(/\b(job|jobs|role|roles|hiring|apply)\b/.test(normalized)
      ? (["job"] as const)
      : []),
    ...(/\b(event|events|workshop|workshops|meetup|meetups|class|classes)\b/.test(
      normalized,
    )
      ? (["event"] as const)
      : []),
    ...(/\b(place|places|space|spaces|venue|venues)\b/.test(normalized)
      ? (["place"] as const)
      : []),
  ];
  const eventOnlyRequest =
    requestedLayers.length === 1 && requestedLayers[0] === "event";
  const workModes = [
    ...(!eventOnlyRequest &&
    /\b(remote|work from home|wfh)\b/.test(normalized) &&
    !excludedTerms.includes("remote")
      ? ["remote"]
      : []),
    ...(!eventOnlyRequest &&
    normalized.includes("hybrid") &&
    !excludedTerms.includes("hybrid")
      ? ["hybrid"]
      : []),
    ...(!eventOnlyRequest &&
    (normalized.includes("in person") || normalized.includes("onsite"))
      ? excludedTerms.some((term) => term === "onsite" || term === "in person")
        ? []
        : ["onsite"]
      : []),
  ];
  const employmentTypes = firstMatchingValue(
    normalized,
    EMPLOYMENT_TERMS,
  ).filter(
    (value) =>
      !excludedTerms.includes(value.replace("_", " ")) &&
      !excludedTerms.includes(value.replace("_", "-")),
  );
  const sectors = firstMatchingValue(normalized, SECTOR_TERMS);
  const entryLevel =
    /\b(entry level|entry-level|junior|no experience|no degree|starting out)\b/.test(
      normalized,
    );
  const noDegree =
    /\b(no degree|no college degree|without a degree|degree not required|(do not|don't|dont) have a degree)\b/.test(
      normalized,
    );
  const beginnerFriendly =
    /\b(beginner|new to|learn|learning|starting out)\b/.test(normalized);
  const locationMatch =
    /\b(?:in|near|around)\s+([a-z][a-z .'-]{1,32}?)(?=\s+(?:with|that|which|paying|for|remote|hybrid|onsite|full[- ]time|part[- ]time|\$)|$)/.exec(
      normalized,
    );
  const rawLocation = locationMatch?.[1];
  const location = rawLocation?.startsWith("person") ? undefined : rawLocation;
  const listedPay = readListedPay(query);
  const terms = queryTerms(listedPay.rest);
  const structuredNoise = new Set([
    ...workModes,
    ...employmentTypes.flatMap((value) => value.split("_")),
    ...(employmentTypes.includes("internship")
      ? ["internships", "intern", "interns"]
      : []),
    ...(employmentTypes.includes("apprenticeship")
      ? ["apprenticeships", "apprentice", "apprentices"]
      : []),
    ...sectors.flatMap((value) => value.split("_")),
    ...excludedTerms.flatMap((value) => value.split(/[ -]/)),
    ...(location?.split(" ") ?? []),
    ...(noDegree ? ["no", "degree", "required", "without", "college"] : []),
  ]);
  const base = {
    query,
    semanticQuery: query,
    goal: isLearningOrMakingRequest(query)
      ? ("make" as const)
      : ("find" as const),
    requestedLayers,
    summary: query
      ? `Results interpreted from “${query}”`
      : "Browse everything currently verified",
    terms,
    roleTerms: terms
      .filter(
        (term) =>
          (!ROLE_NOISE.has(term) || (term === "entry" && !entryLevel)) &&
          !structuredNoise.has(term) &&
          !/^\$?\d/.test(term),
      )
      .slice(0, 8),
    locations: location ? uniqueStrings([location]) : [],
    sectors,
    workModes,
    employmentTypes,
    excludedTerms,
    minimumAnnualPay: parseMinimumAnnualPay(query),
    payListed: listedPay.asked,
    entryLevel,
    noDegree,
    beginnerFriendly,
  };
  return { ...base, criteria: buildCriteria(base) };
}

/**
 * The typed parts a decision model may settle. Every other part of the intent
 * (terms, roles, places, pay, exclusions, degree) is read from the words by
 * the local parser, so a model can never add a constraint the person did not
 * type.
 */
/**
 * A decision over one enum: values with strong evidence for and against.
 * Values in neither list are unsure and leave the parser's reading alone.
 */
export interface PublicSearchDecision<T extends string> {
  accepted: readonly T[];
  rejected: readonly T[];
}

/**
 * The typed parts a decision model may settle. Every other part of the intent
 * (terms, roles, places, pay, exclusions, degree) is read from the words by
 * the local parser, so a model can never add a constraint the person did not
 * type.
 */
export interface RawPublicSearchIntent {
  /** Standalone meaning for a follow-up, assembled by code from earlier turns. */
  resolvedQuery?: string | undefined;
  summary?: string;
  goal?: SearchGoal | undefined;
  requestedLayers?: PublicSearchDecision<PublicMapLayer>;
  sectors?: PublicSearchDecision<SearchSector>;
  workModes?: PublicSearchDecision<SearchWorkMode>;
  employmentTypes?: PublicSearchDecision<SearchEmploymentType>;
  entryLevel?: boolean;
  beginnerFriendly?: boolean;
}

/** The parser's values minus confident rejections, plus confident additions. */
function decideList<T extends string>(
  parsed: readonly string[],
  decision: PublicSearchDecision<T> | undefined,
): string[] {
  if (!decision) {
    return [...parsed];
  }
  const rejected = new Set<string>(decision.rejected);
  return [
    ...new Set([
      ...parsed.filter((value) => !rejected.has(value)),
      ...decision.accepted,
    ]),
  ];
}

export function normalizePublicSearchIntent(
  query: string,
  raw: RawPublicSearchIntent,
): PublicSearchIntent {
  const fallback = buildLocalSearchIntent(query);
  const resolvedQuery = raw.resolvedQuery?.trim().slice(0, MAX_QUERY_LENGTH);
  const semantic = resolvedQuery
    ? buildLocalSearchIntent(resolvedQuery)
    : fallback;
  // Grounding: numeric, place, exclusion, degree, and word-level parts always
  // come from the parser. Typed decisions adjust the parser's enum readings,
  // and a request that names jobs is always a "find".
  const base = {
    query: fallback.query,
    semanticQuery: semantic.query,
    goal: semantic.requestedLayers.includes("job")
      ? ("find" as const)
      : (raw.goal ?? semantic.goal),
    // SAFETY: both sources hold only PublicMapLayer values.
    requestedLayers: decideList(
      semantic.requestedLayers,
      raw.requestedLayers,
    ) as PublicMapLayer[],
    summary: raw.summary?.trim().slice(0, 180) ?? "",
    terms: semantic.terms,
    roleTerms: semantic.roleTerms,
    locations: semantic.locations,
    sectors: decideList(semantic.sectors, raw.sectors),
    workModes: decideList(semantic.workModes, raw.workModes),
    employmentTypes: decideList(semantic.employmentTypes, raw.employmentTypes),
    excludedTerms: semantic.excludedTerms,
    minimumAnnualPay: semantic.minimumAnnualPay,
    payListed: semantic.payListed ?? false,
    entryLevel: raw.entryLevel ?? semantic.entryLevel,
    noDegree: semantic.noDegree,
    beginnerFriendly: raw.beginnerFriendly ?? semantic.beginnerFriendly,
  };
  return { ...base, criteria: buildCriteria(base) };
}

/** Drops the criteria a person removed, so the search runs without them. */
export function removeCriteria(
  intent: PublicSearchIntent,
  removed: readonly RemovableCriterion[],
): PublicSearchIntent {
  if (!removed.length) {
    return intent;
  }
  const without = new Set(removed);
  const base: Omit<PublicSearchIntent, "criteria"> = {
    ...intent,
    goal: without.has("goal") ? "find" : intent.goal,
    requestedLayers: without.has("type") ? [] : intent.requestedLayers,
    locations: without.has("location") ? [] : intent.locations,
    workModes: without.has("work-mode") ? [] : intent.workModes,
    employmentTypes: without.has("employment") ? [] : intent.employmentTypes,
    sectors: without.has("sector") ? [] : intent.sectors,
    minimumAnnualPay: without.has("pay") ? null : intent.minimumAnnualPay,
    payListed: without.has("pay") ? false : (intent.payListed ?? false),
    entryLevel: without.has("entry-level") ? false : intent.entryLevel,
    noDegree: without.has("no-degree") ? false : intent.noDegree,
    beginnerFriendly: without.has("beginner") ? false : intent.beginnerFriendly,
    excludedTerms: without.has("exclude") ? [] : intent.excludedTerms,
  };
  return { ...base, criteria: buildCriteria(base) };
}

/**
 * Applies a person's answers to clarifying questions as explicit filters.
 * They override both the parser and Jev, since the person chose them.
 */
export function applyClarifications(
  intent: PublicSearchIntent,
  answers: ClarificationAnswers,
): PublicSearchIntent {
  const { resultType, workMode, entryLevel } = answers;
  const base: Omit<PublicSearchIntent, "criteria"> = {
    ...intent,
    requestedLayers:
      resultType === undefined
        ? intent.requestedLayers
        : resultType === "any"
          ? []
          : [resultType],
    goal: resultType === "job" ? "find" : intent.goal,
    workModes:
      workMode === undefined
        ? intent.workModes
        : workMode === "any"
          ? []
          : [workMode],
    entryLevel:
      entryLevel === undefined ? intent.entryLevel : entryLevel === "yes",
  };
  return { ...base, criteria: buildCriteria(base) };
}

function isSearchSector(value: string): value is SearchSector {
  return (SEARCH_SECTORS as readonly string[]).includes(value);
}

function isSearchWorkMode(value: string): value is SearchWorkMode {
  return (SEARCH_WORK_MODES as readonly string[]).includes(value);
}

/** The interpreted intent as typed filters, for agents and the UI. */
export function intentFilters(intent: PublicSearchIntent): PublicSearchFilters {
  return {
    goal: intent.goal,
    resultTypes: intent.requestedLayers,
    words: intent.roleTerms,
    locations: intent.locations,
    sectors: intent.sectors.filter(isSearchSector),
    workModes: intent.workModes.filter(isSearchWorkMode),
    employmentTypes: intent.employmentTypes,
    minimumAnnualPay: intent.minimumAnnualPay,
    payListed: intent.payListed ?? false,
    noDegree: intent.noDegree,
    entryLevel: intent.entryLevel,
    beginnerFriendly: intent.beginnerFriendly,
    excluded: intent.excludedTerms,
  };
}

function itemText(item: PublicMapItem): string {
  return cleanText(
    [
      item.title,
      item.organization,
      item.summary,
      item.locationLabel,
      item.sourceName,
      ...item.facts,
    ].join(" "),
  );
}

function openingText(opening: PublicMapOpening): string {
  return cleanText(
    [
      opening.title,
      opening.description ?? "",
      opening.locationLabel,
      opening.openingKind ?? opening.opportunityKind,
      opening.sector,
      opening.workMode,
      opening.employmentType,
      ...opening.skills,
    ].join(" "),
  );
}

const ENTRY_LEVELS: ReadonlySet<string> = new Set(["intern", "entry"]);
const ENTRY_LANGUAGE =
  /\b(entry level|entry-level|junior|assistant|associate|intern|trainee|apprentice|no experience)\b/;

/**
 * Whether a posting is entry-level by what it states: a seniority fact or
 * classification first, then entry-level words in its text. Null when
 * neither says.
 */
export function openingEntryLevel(
  opening: PublicMapOpening,
): { entry: boolean; basis: "posting" | "classified" } | null {
  const seniority = opening.attributes.seniority;
  if (seniority) {
    return { entry: ENTRY_LEVELS.has(seniority.value), basis: seniority.basis };
  }
  return ENTRY_LANGUAGE.test(openingText(opening))
    ? { entry: true, basis: "posting" }
    : null;
}

/** True when the posting states, or was classified, that no degree is needed. */
export function openingNeedsNoDegree(opening: PublicMapOpening): boolean {
  const degree = opening.attributes.degree;
  return degree !== null && degree.value !== "required";
}

/** A required filter the posting contradicts or does not confirm. */
const MISMATCH = -100;

function scoreOpening(opening: PublicMapOpening, intent: PublicSearchIntent) {
  const text = openingText(opening);
  const title = cleanText(opening.title);
  let score = 0;
  const roleMatches = rolesIn(title, intent.roleTerms);
  const skillMatches = intent.roleTerms.filter((term) =>
    opening.skills.includes(cleanText(term)),
  );
  const broaderMatches = includesAny(text, intent.terms);
  if (roleMatches.length) {
    score += Math.min(36, roleMatches.length * 12);
  } else if (skillMatches.length) {
    score += Math.min(36, skillMatches.length * 12);
  } else if (broaderMatches.length) {
    score += Math.min(24, broaderMatches.length * 6);
  }
  const where = cleanText(opening.locationLabel);
  if (intent.locations.length) {
    score += includesAny(where, intent.locations).length ? 18 : 0;
  } else if (includesAny(where, intent.terms).length) {
    // A place typed on its own ("buffalo", "amherst nurse") is a term, and a
    // term found only in the body is too weak to clear the bar: a saved
    // search for "buffalo" matched none of its thousands of openings.
    score += 12;
  }
  if (intent.sectors.length) {
    const publishedSector = cleanText(opening.sector).replace(/[- ]+/g, "_");
    // The sector is the employer's: a software engineer at a bank still is one.
    const doesTheWork = roleMatches.length > 0 || skillMatches.length > 0;
    score += intent.sectors.includes(publishedSector)
      ? 16
      : doesTheWork
        ? 0
        : MISMATCH;
  }
  if (intent.workModes.length) {
    score += intent.workModes.includes(cleanText(opening.workMode))
      ? 18
      : MISMATCH;
  }
  if (intent.employmentTypes.length) {
    score += intent.employmentTypes.includes(cleanText(opening.employmentType))
      ? 18
      : MISMATCH;
  }
  if (intent.minimumAnnualPay !== null) {
    score +=
      opening.annualMinimumPay !== null &&
      opening.annualMinimumPay >= intent.minimumAnnualPay
        ? 22
        : MISMATCH;
  }
  if (intent.payListed && opening.compensation === null) {
    score += MISMATCH;
  } else if (intent.payListed && !intent.terms.length) {
    score += 10;
  }
  if (intent.noDegree) {
    score += openingNeedsNoDegree(opening) ? 24 : MISMATCH;
  }
  if (intent.entryLevel) {
    const level = openingEntryLevel(opening);
    // A stated senior level is a strong signal against, but not a filter.
    score += level === null ? 0 : level.entry ? 18 : -40;
  }
  if (intent.excludedTerms.some((term) => containsSearchTerm(text, term))) {
    score += MISMATCH;
  }
  return score;
}

/**
 * "nurse jobs near Amherst paying $35": place and pay alone clear the bar, so
 * a posting must also hold one of the role words. A word that only names the
 * sector ("tech") is met by the sector itself. One that names the work
 * ("software") must be in the title or skills: descriptions mention software
 * for every desk job.
 */
function holdsRole(
  item: PublicMapItem,
  opening: PublicMapOpening,
  intent: PublicSearchIntent,
): boolean {
  const work = intent.roleTerms.filter((term) =>
    WORK_WORDS.has(cleanText(term)),
  );
  const other = intent.roleTerms.filter(
    (term) =>
      !work.includes(term) &&
      !firstMatchingValue(cleanText(term), SECTOR_TERMS).length,
  );
  return (
    work.length + other.length === 0 ||
    rolesIn([opening.title, ...opening.skills].join(" "), work).length > 0 ||
    includesAny(`${openingText(opening)} ${cleanText(item.title)}`, other)
      .length > 0
  );
}

/**
 * The hiring organizations a request names, so "jobs at M&T Bank" is not
 * answered with every posting that says bank. A short form counts after "at".
 */
function namedEmployers(
  items: readonly PublicMapItem[],
  query: string,
): ReadonlySet<string> {
  const text = ` ${cleanText(query)} `;
  const after = /\bat ([a-z0-9][a-z0-9 .'-]*) $/.exec(text)?.[1];
  const short =
    after && !/^(?:the|a|an|buffalo|western|wny|least|night)\b/.test(after)
      ? after
      : null;
  return new Set(
    items.flatMap((item) => {
      const name = cleanText(item.title);
      const named =
        item.openings?.length &&
        ((name.includes(" ") && text.includes(` ${name} `)) ||
          text.includes(` at ${name} `) ||
          (short && name.startsWith(`${short} `)));
      return named ? [item.id] : [];
    }),
  );
}

function scoreItem(
  item: PublicMapItem,
  intent: PublicSearchIntent,
  directTerms: readonly string[],
  precise: boolean,
  employerNamed: boolean,
): RankedHit[] {
  const text = itemText(item);
  if (intent.excludedTerms.some((term) => containsSearchTerm(text, term))) {
    return [];
  }

  if (item.openings?.length) {
    const roleEvidence = rolesIn(
      [text, ...item.openings.map(openingText)].join(" "),
      intent.roleTerms,
    );
    if (intent.roleTerms.length && !roleEvidence.length) {
      return [];
    }
    return item.openings.flatMap((opening) => {
      const score =
        precise && !holdsRole(item, opening, intent)
          ? 0
          : scoreOpening(opening, intent) + (employerNamed ? 20 : 0);
      return score > 0
        ? [
            {
              itemId: item.id,
              postingId: opening.id,
              score: Math.min(100, score),
            },
          ]
        : [];
    });
  }

  if (directTerms.length >= 3 && includesAny(text, directTerms).length < 2) {
    return [];
  }

  let score = Math.min(60, includesAny(text, intent.terms).length * 10);
  if (
    intent.locations.length &&
    includesAny(cleanText(item.locationLabel), intent.locations).length
  ) {
    score += 18;
  }
  if (intent.beginnerFriendly && BEGINNER_LANGUAGE.test(text)) {
    score += 22;
  }
  return score > 0
    ? [{ itemId: item.id, postingId: null, score: Math.min(100, score) }]
    : [];
}

const BEGINNER_LANGUAGE =
  /\b(beginner|beginners|all levels|student|students|learn|learning|open to all)\b/;

/** True when a listing's published text welcomes beginners or learners. */
export function listingWelcomesBeginners(item: PublicMapItem): boolean {
  return BEGINNER_LANGUAGE.test(itemText(item));
}

/** True when a published location label names one of the requested places. */
export function locationMatches(
  label: string,
  locations: readonly string[],
): boolean {
  return includesAny(cleanText(label), locations).length > 0;
}

/**
 * `precise` (the default) asks a result to match most of what was typed.
 * `broad` keeps anything that matches one concept, for a judge to sort out;
 * hard filters (layers, work mode, schedule, pay, degree, exclusions) apply
 * to both.
 */
export type PublicSearchRecall = "precise" | "broad";

/**
 * Every matching posting, event, and place, best first. Organizations are
 * not results here: each of their matching postings is its own hit.
 */
export function rankPublicMapItems(
  items: readonly PublicMapItem[],
  intent: PublicSearchIntent,
  layers: readonly PublicMapLayer[],
  recall: PublicSearchRecall = "precise",
): RankedHit[] {
  if (!intent.query) {
    return [];
  }
  const layerSet = new Set(layers);
  const requestedLayerSet = new Set(intent.requestedLayers);
  const hasJobConstraints = Boolean(
    intent.workModes.length ||
    intent.employmentTypes.length ||
    intent.minimumAnnualPay !== null ||
    intent.payListed ||
    intent.entryLevel ||
    intent.noDegree,
  );
  const hasSelectedRequestedLayer = intent.requestedLayers.some((layer) =>
    layerSet.has(layer),
  );
  const jobOnlyConstraints =
    hasJobConstraints &&
    (intent.requestedLayers.length === 0 || requestedLayerSet.has("job"));
  if (
    (intent.requestedLayers.length > 0 && !hasSelectedRequestedLayer) ||
    (jobOnlyConstraints && !layerSet.has("job"))
  ) {
    return [];
  }
  const employers = layerSet.has("job")
    ? namedEmployers(items, intent.semanticQuery)
    : new Set<string>();
  if (employers.size) {
    // "University at Buffalo" names an employer, not the education sector.
    const names = items
      .filter((item) => employers.has(item.id))
      .map((item) => cleanText(item.title))
      .join(" ");
    const fromName = firstMatchingValue(names, SECTOR_TERMS);
    intent = {
      ...intent,
      sectors: intent.sectors.filter((sector) => !fromName.includes(sector)),
    };
  }
  const candidates = items.filter(
    (item) =>
      (employers.size === 0 || employers.has(item.id)) &&
      publicMapItemLayers(item).some((layer) => layerSet.has(layer)) &&
      (requestedLayerSet.size === 0 ||
        publicMapItemLayers(item).some((layer) =>
          requestedLayerSet.has(layer),
        )) &&
      (!jobOnlyConstraints || item.kind === "job") &&
      (intent.goal !== "make" || item.kind !== "job"),
  );
  const hasContentConstraints = Boolean(
    intent.terms.length ||
    intent.roleTerms.length ||
    intent.locations.length ||
    intent.sectors.length ||
    intent.workModes.length ||
    intent.employmentTypes.length ||
    intent.excludedTerms.length ||
    intent.minimumAnnualPay !== null ||
    intent.payListed ||
    intent.entryLevel ||
    intent.noDegree ||
    intent.beginnerFriendly,
  );
  if (!hasContentConstraints && !employers.size) {
    if (requestedLayerSet.size === 0) {
      return [];
    }
    return candidates.map((item) => ({
      itemId: item.id,
      postingId: null,
      score: 1,
    }));
  }
  const locationTerms = new Set(
    intent.locations.flatMap((location) => cleanText(location).split(" ")),
  );
  const directTerms = sanitizeSearchTerms(
    cleanText(readListedPay(intent.semanticQuery).rest).split(" "),
  ).filter(
    (term) =>
      !locationTerms.has(term) &&
      !intent.excludedTerms.some((excluded) =>
        containsSearchTerm(term, excluded),
      ),
  );
  // Semantic expansions should improve recall, not quietly raise the bar a
  // result has to clear. Base strictness on what the person actually typed.
  const requestedConceptCount = new Set(directTerms).size;
  const minimumScore =
    recall === "broad" ? 1 : requestedConceptCount > 1 ? 20 : 10;
  return candidates
    .flatMap((item) =>
      scoreItem(
        item,
        intent,
        recall === "broad" ? [] : directTerms,
        recall === "precise",
        employers.size > 0,
      ),
    )
    .map((hit, index) => ({ hit, index }))
    .filter(({ hit }) => hit.score >= minimumScore)
    .sort(
      (left, right) =>
        right.hit.score - left.hit.score || left.index - right.index,
    )
    .map(({ hit }) => hit);
}

export function describeIntent(intent: PublicSearchIntent): string {
  if (intent.summary) {
    return intent.summary;
  }
  const values = intent.criteria.map((criterion) =>
    criterion.id === "exclude"
      ? `excluding ${criterion.value}`
      : criterion.value,
  );
  return values.length
    ? `Searching ${values.join(", ")}`
    : `Searching published results for “${intent.query}”`;
}

export function isLearningOrMakingRequest(rawQuery: string): boolean {
  const query = cleanText(rawQuery);
  if (/\b(job|jobs|role|roles|hiring|apply|salary)\b/.test(query)) {
    return false;
  }
  return /\b(idea|learn|learning|make|making|build|building|create|creating|prototype|question|start|starting|unfinished|solve|solving)\b/.test(
    query,
  );
}

export {
  SEARCH_EMPLOYMENT_TYPES,
  SEARCH_GOALS,
  SEARCH_SECTORS,
  SEARCH_WORK_MODES,
  type PublicSearchCriterion,
  type PublicSearchMode,
  type PublicSearchRelevance,
  type PublicSearchResponse,
  type PublicSearchStrength,
  type SearchEmploymentType,
  type SearchSector,
  type SearchWorkMode,
} from "./searchContract";
