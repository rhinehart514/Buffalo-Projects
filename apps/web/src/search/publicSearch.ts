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

import { readPlaces, segmentText } from "@/places/searchPlaces";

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
];

const SEMANTIC_EXPANSIONS = {
  design: ["designer", "ux", "ui", "graphic", "creative"],
  people: ["community", "customer", "client", "support", "service"],
  ai: ["artificial intelligence", "machine learning", "llm", "automation"],
  beginner: ["entry level", "junior", "assistant", "associate", "intern"],
  learn: ["training", "workshop", "class", "beginner", "education"],
  build: ["maker", "hackathon", "workshop", "project", "developer"],
  // No posting is filed under this schedule; its title or text says it.
  apprenticeship: ["apprenticeship", "apprentice"],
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

/**
 * A request's words, without the periods that end its sentences: "a job in
 * Buffalo." asks for Buffalo. Periods inside a word ("node.js") stay.
 */
function requestText(value: string): string {
  return cleanText(value)
    .replace(/\.+(?= |$)/g, "")
    .replace(/\bn\.y(?= |$)/g, "ny")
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
    case "apprenticeship":
    case "apprenticeships":
    case "apprentice":
    case "apprentices":
      return SEMANTIC_EXPANSIONS.apprenticeship;
    default:
      return [];
  }
}

function queryTerms(query: string): string[] {
  const tokens = requestText(query).split(" ").filter(Boolean);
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

/** Words before or after an amount that make it the most, not the least. */
const CEILING_BEFORE =
  /\b(?:under|below|less than|lower than|up to|at (?:the )?most|no (?:more|higher) than|not (?:more than|over|above|exceeding)|capped at|as much as|max(?:imum)?(?: (?:pay|salary|wage|rate))?(?: (?:of|is))?)(?:\s+(?:about|around|roughly))?\s*$/i;
const CEILING_AFTER =
  /^\s*(?:or (?:less|under|below|lower)|max(?:imum)?|at (?:the )?most)\b/i;
/** "no less than $20" is a least amount all the same. */
const FLOOR_BEFORE =
  /\b(?:no|not|nothing) (?:less than|lower than|under|below)\s*$/i;

interface PayAsk {
  index: number;
  words: string;
  /** Null when the amount is outside what a job pays. */
  annual: number | null;
  /** "under $20 an hour": the most, which no filter applies. */
  ceiling: boolean;
}

/** Every amount a query names; yearly ones only when none is hourly. */
function payAsks(query: string): PayAsk[] {
  const read = (
    pattern: RegExp,
    annual: (match: RegExpExecArray) => number,
    [least, most]: readonly [number, number],
  ) =>
    [...query.matchAll(new RegExp(pattern.source, "gi"))].map(
      (match): PayAsk => {
        const words = match[0];
        const before = query.slice(0, match.index + words.search(/[$\d]/));
        const after = query.slice(match.index + words.length);
        const value = annual(match);
        return {
          index: match.index,
          words,
          annual: value >= least && value <= most ? value : null,
          ceiling:
            (CEILING_BEFORE.test(before) && !FLOOR_BEFORE.test(before)) ||
            CEILING_AFTER.test(after),
        };
      },
    );
  const hourly = read(
    HOURLY_PAY,
    (match) => Math.round(Number(match[1] ?? match[2]) * HOURS_A_YEAR),
    [5 * HOURS_A_YEAR, 500 * HOURS_A_YEAR],
  );
  return hourly.length
    ? hourly
    : read(
        ANNUAL_PAY,
        ([, thousands, rest]) =>
          rest ? Number(`${thousands}${rest}`) : Number(thousands) * 1_000,
        [10_000, 1_000_000],
      );
}

/**
 * The least pay a query asks for, as a year's pay so hourly and yearly
 * postings compare on the same scale (an hour is 2,080 a year, as
 * `annualMinimumPay` counts it), with the words it was read from. Fixed
 * rules, no model; null when the query names no least pay, as when it asks
 * for pay "under $20 an hour".
 */
export function readMinimumPay(
  query: string,
): { annual: number; words: string } | null {
  const floor = payAsks(query).find((ask) => !ask.ceiling);
  return floor && floor.annual !== null
    ? { annual: floor.annual, words: floor.words }
    : null;
}

const PAY_LEAD =
  /(?:\b(?:that|which|pays?|paying|paid|making|earning|salary|wages?|starting|at|the|least|over|above|more|higher|than|minimum|min|from|of|is|under|below|less|lower|up|to|most|max|maximum|no|not|nothing|exceeding|capped|as|much|about|around|roughly) )+$/i;
const PAY_TRAIL =
  /^\s*(?:\+|(?:or (?:more|higher|above|over|less|under|below|lower)|and (?:up|above)|plus|minimum|min|max(?:imum)?|at (?:the )?(?:least|most))\b)/i;

/** The query without its amounts and the words that only frame them. */
function withoutPayAsks(query: string): string {
  return payAsks(query).reduceRight((text, { index, words }) => {
    const before = text.slice(0, index).replace(PAY_LEAD, "");
    const after = text.slice(index + words.length).replace(PAY_TRAIL, "");
    return `${before} , ${after}`;
  }, query);
}

/** What is left to match as words once pay is read. */
function wordsBesidePay(query: string): string {
  return readListedPay(withoutPayAsks(query)).rest;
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
  const text = requestText(query);
  const rest = text.replace(LISTED_PAY, " ").replace(/\s+/g, " ").trim();
  return rest === text ? { asked: false, rest: query } : { asked: true, rest };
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
  return readLocalIntent(rawQuery, true);
}

function readLocalIntent(
  rawQuery: string,
  withPlaces: boolean,
): PublicSearchIntent {
  const query = rawQuery.trim().slice(0, MAX_QUERY_LENGTH);
  const normalized = requestText(query);
  const excludedTerms = excludedSearchTerms(normalized);
  const requestedLayers: PublicMapLayer[] = [
    ...(/\b(job|jobs|role|roles|hiring|apply|apprentices?|apprenticeships?)\b/.test(
      normalized,
    )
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
  const places = withPlaces ? readPlaces(segmentText(query)) : null;
  const listedPay = readListedPay(query);
  const terms = queryTerms(wordsBesidePay(query));
  const structuredNoise = new Set([
    ...workModes,
    ...employmentTypes.flatMap((value) => value.split("_")),
    ...(employmentTypes.includes("internship")
      ? ["internships", "intern", "interns"]
      : []),
    ...sectors.flatMap((value) => value.split("_")),
    ...excludedTerms.flatMap((value) => value.split(/[ -]/)),
    ...(places?.words ?? []),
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
    locations: uniqueStrings(places?.locations ?? []),
    sectors,
    workModes,
    employmentTypes,
    excludedTerms,
    minimumAnnualPay: readMinimumPay(query)?.annual ?? null,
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

const ENTRY_LEVEL_WORDS =
  /\b(?:entry[ -]level|junior|no experience|starting out)\b/g;
const NO_DEGREE_WORDS =
  /\b(?:no (?:college )?degree(?: (?:required|needed|necessary))?|without a (?:college )?degree|degree not required|(?:do not|don't|dont) have a degree)\b/g;
/** "workshop" and "class" stay: they say what the thing is, not only its kind. */
const TYPE_WORDS =
  /\b(?:jobs?|roles?|hiring|apply|events?|meetups?|places?|spaces?|venues?)\b/g;
const WORK_MODE_WORDS =
  /\b(?:remote|work from home|wfh|hybrid|in[ -]person|on-?site)\b/g;
const EMPLOYMENT_WORDS =
  /\b(?:(?:part|full)[ -]time|interns?(?:hips?)?|temp(?:orary)?|seasonal|contract|freelance)\b/g;
const EXCLUSION_WORDS =
  /\b(?:but )?(?:not|without|excluding|exclude|except) (?:remote|hybrid|on-?site|in[ -]person|(?:part|full)[ -]time|contract|temporary|seasonal|internship|senior)\b/g;
const BEGINNER_WORDS = /\b(?:beginners?|new to|learn|learning|starting out)\b/g;

/**
 * Drops the words that named a sector. Words for the work itself ("nursing")
 * stay, and so does an employer's name after "at".
 */
function withoutSectorWords(text: string, sectors: readonly string[]): string {
  const aliases = SECTOR_TERMS.filter(([sector]) => sectors.includes(sector))
    .flatMap(([, words]) => words)
    .filter((word) => !WORK_WORDS.has(word));
  if (!aliases.length) {
    return text;
  }
  const employerAt = text.search(/\bat (?!least|most|home|night)/);
  return text.replace(
    new RegExp(`\\b(?:${aliases.join("|")})\\b(?! (?:at|of)\\b)`, "g"),
    (word: string, index: number) =>
      employerAt >= 0 && index > employerAt ? word : " , ",
  );
}

/** The request without the words the removed criteria were read from. */
function withoutCriteriaWords(
  intent: PublicSearchIntent,
  without: ReadonlySet<RemovableCriterion>,
): string {
  let text = segmentText(intent.semanticQuery);
  if (without.has("location")) {
    text = readPlaces(text).rest;
  }
  if (without.has("pay")) {
    text = wordsBesidePay(text);
  }
  if (without.has("sector")) {
    text = withoutSectorWords(text, intent.sectors);
  }
  // "but not remote" is one phrase, so it goes before "remote" does.
  const phrases: readonly (readonly [RemovableCriterion, RegExp])[] = [
    ["exclude", EXCLUSION_WORDS],
    ["work-mode", WORK_MODE_WORDS],
    ["employment", EMPLOYMENT_WORDS],
    ["entry-level", ENTRY_LEVEL_WORDS],
    ["no-degree", NO_DEGREE_WORDS],
    ["beginner", BEGINNER_WORDS],
    ["goal", MAKING_WORDS],
    ["type", TYPE_WORDS],
  ];
  for (const [id, words] of phrases) {
    if (without.has(id)) {
      text = text.replace(words, " , ");
    }
  }
  return segmentText(text);
}

/**
 * Drops the criteria a person removed and the words they were read from, so
 * the search runs as if those words were never typed.
 */
export function removeCriteria(
  intent: PublicSearchIntent,
  removed: readonly RemovableCriterion[],
): PublicSearchIntent {
  if (!removed.length) {
    return intent;
  }
  const without = new Set(removed);
  const text = withoutCriteriaWords(intent, without);
  const left = readLocalIntent(text, !without.has("location"));
  // "no degree" also reads as entry-level; without it, only other words do.
  const entryFromDegree =
    without.has("no-degree") &&
    !left.entryLevel &&
    buildLocalSearchIntent(intent.semanticQuery).entryLevel;
  const base: Omit<PublicSearchIntent, "criteria"> = {
    ...intent,
    semanticQuery: cleanText(text)
      .split(" ")
      .every((word) => STOP_WORDS.has(word) || !word)
      ? ""
      : text,
    terms: left.terms,
    roleTerms: left.roleTerms,
    goal: without.has("goal") ? "find" : intent.goal,
    requestedLayers: without.has("type") ? [] : intent.requestedLayers,
    locations: without.has("location") ? [] : intent.locations,
    workModes: without.has("work-mode") ? [] : intent.workModes,
    employmentTypes: without.has("employment") ? [] : intent.employmentTypes,
    sectors: without.has("sector") ? [] : intent.sectors,
    minimumAnnualPay: without.has("pay") ? null : intent.minimumAnnualPay,
    payListed: without.has("pay") ? false : (intent.payListed ?? false),
    entryLevel:
      without.has("entry-level") || entryFromDegree ? false : intent.entryLevel,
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
    score += intent.workModes.includes(opening.workMode) ? 18 : MISMATCH;
  }
  if (intent.employmentTypes.length) {
    score += intent.employmentTypes.includes(opening.employmentType)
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
  const text = ` ${requestText(query)} `;
  const after = /\bat ([a-z0-9][a-z0-9 .'-]*) $/.exec(text)?.[1];
  const short =
    after && !/^(?:the|a|an|buffalo|western|wny|least|night)\b/.test(after)
      ? after
      : null;
  return new Set(
    items.flatMap((item) => {
      // "Acme Inc." loses its period here because the request did.
      const name = requestText(item.title);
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
    // Empty once every filter typed was removed: browse, rather than nothing.
    if (requestedLayerSet.size === 0 && intent.semanticQuery) {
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
    requestText(wordsBesidePay(intent.semanticQuery)).split(" "),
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

const MAKING_WORDS =
  /\b(?:idea|learn|learning|make|making|build|building|create|creating|prototype|question|start|starting|unfinished|solve|solving)\b/g;

export function isLearningOrMakingRequest(rawQuery: string): boolean {
  const query = cleanText(rawQuery);
  if (/\b(job|jobs|role|roles|hiring|apply|salary)\b/.test(query)) {
    return false;
  }
  return query.search(MAKING_WORDS) >= 0;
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
