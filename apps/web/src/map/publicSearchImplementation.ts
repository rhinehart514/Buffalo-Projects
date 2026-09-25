// Internal parsing and ranking implementation. Callers use publicSearch.ts.
import type { PublicMapItem, PublicMapLayer } from "./types";
import { publicMapItemLayers } from "./view";

export type PublicSearchStrength = "required" | "preferred";

export interface PublicSearchCriterion {
  id: string;
  label: string;
  value: string;
  strength: PublicSearchStrength;
}

export interface PublicSearchIntent {
  query: string;
  /** Standalone meaning used for matching when `query` is a follow-up turn. */
  semanticQuery: string;
  goal: "find" | "make";
  requestedLayers: PublicMapLayer[];
  summary: string;
  terms: string[];
  roleTerms: string[];
  locations: string[];
  sectors: string[];
  workModes: string[];
  employmentTypes: string[];
  excludedTerms: string[];
  minimumAnnualPay: number | null;
  entryLevel: boolean;
  /** The person asked for roles that need no degree. Read from their words only. */
  noDegree: boolean;
  beginnerFriendly: boolean;
  criteria: PublicSearchCriterion[];
}

export interface PublicSearchMatch {
  id: string;
  score: number;
  why: string[];
  gaps: string[];
  matchingOpeningIds: string[];
}

export interface PublicSearchResponse {
  query: string;
  goal: "find" | "make";
  layers: PublicMapLayer[];
  mode: "ai" | "local";
  interpretation: string;
  criteria: PublicSearchCriterion[];
  matches: PublicSearchMatch[];
}

export interface PublicSearchConversationTurn {
  query: string;
  interpretation: string;
}

const MAX_QUERY_LENGTH = 240;
const MAX_LIST_VALUES = 12;
const MAX_LIST_VALUE_LENGTH = 48;
const STOP_WORDS = new Set([
  "a",
  "about",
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
  "please",
  "paid",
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

const EMPLOYMENT_TERMS: ReadonlyArray<readonly [string, readonly string[]]> = [
  ["part_time", ["part time", "part-time"]],
  ["full_time", ["full time", "full-time"]],
  ["internship", ["internship", "intern"]],
  ["temporary", ["temporary", "temp"]],
  ["seasonal", ["seasonal"]],
  ["contract", ["contract", "freelance"]],
  ["apprenticeship", ["apprenticeship", "apprentice"]],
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

function uniqueDisplayStrings(values: readonly string[]): string[] {
  const seen = new Set<string>();
  return values.filter((value) => {
    const key = cleanText(value);
    if (!key || seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });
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

function parseMinimumAnnualPay(query: string): number | null {
  const annual =
    /(?:\$|at least |over |above )(\d{2,3})(?:[,.]?(\d{3})|k)\b/i.exec(query);
  if (!annual) {
    return null;
  }
  const leading = Number(annual[1]);
  const value = annual[2]
    ? Number(`${annual[1]}${annual[2]}`)
    : leading * 1_000;
  return Number.isFinite(value) && value >= 10_000 && value <= 1_000_000
    ? value
    : null;
}

function formatSearchValue(value: string): string {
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
    id: string,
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
  const terms = queryTerms(query);
  const structuredNoise = new Set([
    ...workModes,
    ...employmentTypes.flatMap((value) => value.split("_")),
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
          !ROLE_NOISE.has(term) &&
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
    entryLevel,
    noDegree,
    beginnerFriendly,
  };
  return { ...base, criteria: buildCriteria(base) };
}

export interface RawPublicSearchIntent {
  resolvedQuery?: string;
  goal?: "find" | "make";
  requestedLayers?: PublicMapLayer[];
  summary?: string;
  terms?: string[];
  roleTerms?: string[];
  locations?: string[];
  sectors?: string[];
  workModes?: string[];
  employmentTypes?: string[];
  excludedTerms?: string[];
  minimumAnnualPay?: number | null;
  entryLevel?: boolean;
  beginnerFriendly?: boolean;
}

export function normalizePublicSearchIntent(
  query: string,
  raw: RawPublicSearchIntent,
): PublicSearchIntent {
  const fallback = buildLocalSearchIntent(query);
  const resolvedQuery = raw.resolvedQuery?.trim().slice(0, MAX_QUERY_LENGTH);
  const semanticFallback = resolvedQuery
    ? buildLocalSearchIntent(resolvedQuery)
    : fallback;
  const normalizedQuery = cleanText(semanticFallback.query);
  const asList = (value?: string[]): string[] => uniqueStrings(value ?? []);
  const asEnumList = (value?: string[]): string[] =>
    asList(value).map((entry) => entry.replace(/[- ]+/g, "_"));
  // Numeric and exclusion constraints can erase truthful results. The local
  // parser owns them unless the model value is visibly grounded in the query.
  const minimumAnnualPay = semanticFallback.minimumAnnualPay;
  const summary = raw.summary?.trim()
    ? raw.summary.trim().slice(0, 180)
    : fallback.summary;
  const rolePhrases = sanitizeSearchTerms(raw.roleTerms ?? []);
  const roles = sanitizeSearchTerms([
    ...rolePhrases,
    ...rolePhrases.flatMap((role) => role.split(" ")),
  ]).filter((role) => !ROLE_NOISE.has(role));
  const terms = sanitizeSearchTerms(raw.terms ?? []);
  const locations = asList(raw.locations).filter((location) =>
    containsSearchTerm(normalizedQuery, location),
  );
  const modelExcludedTerms = asList(raw.excludedTerms).filter((term) =>
    containsSearchTerm(normalizedQuery, term),
  );
  const allowedSectors = new Set([
    "healthcare",
    "technology",
    "education",
    "public_service",
    "arts_culture",
    "nonprofit_community",
    "finance_insurance",
    "professional_services",
    "manufacturing",
    "construction_trades",
    "energy_utilities",
    "logistics_transportation",
    "retail_hospitality_food",
    "media",
    "training_apprenticeship",
  ]);
  const allowedWorkModes = new Set(["remote", "hybrid", "onsite"]);
  const allowedEmploymentTypes = new Set([
    "full_time",
    "part_time",
    "temporary",
    "seasonal",
    "contract",
    "internship",
    "fellowship",
    "per_diem",
    "civil_service",
    "apprenticeship",
  ]);
  const sectors = asEnumList(raw.sectors).filter((value) =>
    allowedSectors.has(value),
  );
  const workModes = asEnumList(raw.workModes).filter((value) =>
    allowedWorkModes.has(value),
  );
  const employmentTypes = asEnumList(raw.employmentTypes).filter((value) =>
    allowedEmploymentTypes.has(value),
  );
  const base = {
    query: fallback.query,
    semanticQuery: semanticFallback.query,
    goal: semanticFallback.requestedLayers.includes("job")
      ? "find"
      : (raw.goal ?? semanticFallback.goal),
    // SAFETY: the filter immediately below admits only PublicMapLayer values.
    requestedLayers: uniqueDisplayStrings(
      [
        ...semanticFallback.requestedLayers,
        ...(raw.requestedLayers ?? []),
      ].filter((layer) => ["job", "event", "place"].includes(layer)),
    ) as PublicMapLayer[],
    summary,
    terms: terms.length ? terms : semanticFallback.terms,
    roleTerms: roles.length ? roles : semanticFallback.roleTerms,
    locations: locations.length ? locations : semanticFallback.locations,
    sectors: sectors.length ? sectors : semanticFallback.sectors,
    workModes: workModes.length ? workModes : semanticFallback.workModes,
    employmentTypes: employmentTypes.length
      ? employmentTypes
      : semanticFallback.employmentTypes,
    excludedTerms: uniqueStrings([
      ...semanticFallback.excludedTerms,
      ...modelExcludedTerms,
    ]),
    minimumAnnualPay,
    entryLevel: raw.entryLevel ?? semanticFallback.entryLevel,
    noDegree: semanticFallback.noDegree,
    beginnerFriendly: raw.beginnerFriendly ?? semanticFallback.beginnerFriendly,
  };
  return { ...base, criteria: buildCriteria(base) };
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

function openingText(
  opening: NonNullable<PublicMapItem["openings"]>[number],
): string {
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

function scoreOpening(
  opening: NonNullable<PublicMapItem["openings"]>[number],
  intent: PublicSearchIntent,
) {
  const text = openingText(opening);
  const title = cleanText(opening.title);
  let score = 0;
  const why: string[] = [];
  const gaps: string[] = [];
  const roleMatches = includesAny(title, intent.roleTerms);
  const skillMatches = intent.roleTerms.filter((term) =>
    opening.skills.includes(cleanText(term)),
  );
  const broaderMatches = includesAny(text, intent.terms);
  if (roleMatches.length) {
    score += Math.min(36, roleMatches.length * 12);
    why.push(`Role matches ${roleMatches.slice(0, 2).join(" and ")}`);
  } else if (skillMatches.length) {
    score += Math.min(36, skillMatches.length * 12);
    why.push(`The posting asks for ${skillMatches.slice(0, 2).join(" and ")}`);
  } else if (broaderMatches.length) {
    score += Math.min(24, broaderMatches.length * 6);
    why.push(`Listing mentions ${broaderMatches.slice(0, 2).join(" and ")}`);
  }
  if (intent.locations.length) {
    const matches = includesAny(
      cleanText(opening.locationLabel),
      intent.locations,
    );
    if (matches.length) {
      score += 18;
      why.push(`Location matches ${matches[0]}`);
    } else {
      gaps.push(`Location is listed as ${opening.locationLabel}`);
    }
  }
  if (intent.sectors.length) {
    const publishedSector = cleanText(opening.sector).replace(/[- ]+/g, "_");
    if (intent.sectors.includes(publishedSector)) {
      score += 16;
      why.push(`${formatSearchValue(opening.sector)} opening`);
    } else {
      score -= 100;
      gaps.push(`Published field: ${formatSearchValue(opening.sector)}`);
    }
  }
  if (intent.workModes.length) {
    if (intent.workModes.includes(cleanText(opening.workMode))) {
      score += 18;
      why.push(`${formatSearchValue(opening.workMode)} work`);
    } else if (opening.workMode === "unknown") {
      score -= 100;
      gaps.push("Work arrangement is not confirmed by the source");
    } else {
      score -= 100;
      gaps.push(`Published work style: ${formatSearchValue(opening.workMode)}`);
    }
  }
  if (intent.employmentTypes.length) {
    if (intent.employmentTypes.includes(cleanText(opening.employmentType))) {
      score += 18;
      why.push(formatSearchValue(opening.employmentType));
    } else if (opening.employmentType === "unknown") {
      score -= 100;
      gaps.push("Schedule is not confirmed by the source");
    } else {
      score -= 100;
      gaps.push(
        `Published schedule: ${formatSearchValue(opening.employmentType)}`,
      );
    }
  }
  if (intent.minimumAnnualPay !== null) {
    if (
      opening.annualMinimumPay !== null &&
      opening.annualMinimumPay >= intent.minimumAnnualPay
    ) {
      score += 22;
      why.push("Disclosed pay meets the requested minimum");
    } else if (opening.annualMinimumPay === null) {
      score -= 100;
      gaps.push("Pay minimum is not confirmed by the source");
    } else {
      score -= 100;
      gaps.push("Disclosed pay is below the requested minimum");
    }
  }
  if (intent.noDegree) {
    if (opening.noDegreeRequired) {
      score += 24;
      why.push(
        opening.degreeBasis === "classified"
          ? "Classified as not requiring a degree"
          : "The posting says no degree is required",
      );
    } else {
      score -= 100;
      gaps.push("The posting does not say a degree is optional");
    }
  }
  if (intent.entryLevel) {
    if (
      /\b(entry level|entry-level|junior|assistant|associate|intern|trainee|apprentice|no experience)\b/.test(
        text,
      )
    ) {
      score += 18;
      why.push("The source uses entry-level or learning language");
    } else {
      gaps.push("Entry requirements need checking at the source");
    }
  }
  if (intent.excludedTerms.some((term) => containsSearchTerm(text, term))) {
    score -= 100;
  }
  return { score, why, gaps };
}

function scoreItem(
  item: PublicMapItem,
  intent: PublicSearchIntent,
  directTerms: readonly string[],
): PublicSearchMatch | null {
  const text = itemText(item);
  if (intent.excludedTerms.some((term) => containsSearchTerm(text, term))) {
    return null;
  }

  if (item.openings?.length) {
    const roleEvidence = includesAny(
      [text, ...item.openings.map(openingText)].join(" "),
      intent.roleTerms,
    );
    if (intent.roleTerms.length && !roleEvidence.length) {
      return null;
    }
    const openingMatches = item.openings
      .map((opening) => ({ opening, ...scoreOpening(opening, intent) }))
      .filter((match) => match.score > 0)
      .sort((left, right) => right.score - left.score);
    const best = openingMatches[0];
    if (!best) {
      return null;
    }
    return {
      id: item.id,
      score: Math.max(1, Math.min(100, best.score)),
      why: uniqueDisplayStrings(best.why).slice(0, 3),
      gaps: uniqueDisplayStrings(best.gaps).slice(0, 2),
      matchingOpeningIds: openingMatches
        .slice(0, 8)
        .map(({ opening }) => opening.id),
    };
  }

  if (directTerms.length >= 3 && includesAny(text, directTerms).length < 2) {
    return null;
  }

  const matches = includesAny(text, intent.terms);
  let score = Math.min(60, matches.length * 10);
  const why: string[] = [];
  const gaps: string[] = [];
  if (matches.length) {
    why.push(`Matches ${matches.slice(0, 3).join(", ")}`);
  }
  if (intent.locations.length) {
    const locationMatches = includesAny(
      cleanText(item.locationLabel),
      intent.locations,
    );
    if (locationMatches.length) {
      score += 18;
      why.push(`Location matches ${locationMatches[0]}`);
    }
  }
  if (
    intent.beginnerFriendly &&
    /\b(beginner|beginners|all levels|student|students|learn|learning|open to all)\b/.test(
      text,
    )
  ) {
    score += 22;
    why.push("The published audience welcomes learning or beginners");
  } else if (intent.beginnerFriendly && item.kind === "event") {
    gaps.push("Beginner access is not explicit in the published details");
  }
  if (score <= 0) {
    return null;
  }
  return {
    id: item.id,
    score: Math.min(100, score),
    why: why.slice(0, 3),
    gaps: gaps.slice(0, 2),
    matchingOpeningIds: [],
  };
}

export function rankPublicMapItems(
  items: readonly PublicMapItem[],
  intent: PublicSearchIntent,
  layers: readonly PublicMapLayer[],
  limit = 100,
): PublicSearchMatch[] {
  if (!intent.query) {
    return [];
  }
  const layerSet = new Set(layers);
  const requestedLayerSet = new Set(intent.requestedLayers);
  const hasJobConstraints = Boolean(
    intent.workModes.length ||
    intent.employmentTypes.length ||
    intent.minimumAnnualPay !== null ||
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
  const candidates = items.filter(
    (item) =>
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
    intent.entryLevel ||
    intent.noDegree ||
    intent.beginnerFriendly,
  );
  if (!hasContentConstraints) {
    if (requestedLayerSet.size === 0) {
      return [];
    }
    return candidates
      .slice(0, Math.max(1, Math.min(limit, 200)))
      .map((item) => ({
        id: item.id,
        score: 1,
        why: ["Shown in the selected map layer"],
        gaps: [],
        matchingOpeningIds: [],
      }));
  }
  const locationTerms = new Set(
    intent.locations.flatMap((location) => cleanText(location).split(" ")),
  );
  const directTerms = sanitizeSearchTerms(
    cleanText(intent.semanticQuery).split(" "),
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
  const minimumScore = requestedConceptCount > 1 ? 20 : 10;
  const ranked = candidates
    .map((item, index) => ({
      match: scoreItem(item, intent, directTerms),
      index,
    }))
    .filter(
      (entry): entry is { match: PublicSearchMatch; index: number } =>
        entry.match !== null && entry.match.score >= minimumScore,
    )
    .sort(
      (left, right) =>
        right.match.score - left.match.score || left.index - right.index,
    )
    .slice(0, Math.max(1, Math.min(limit, 200)))
    .map(({ match }) => match);

  return ranked;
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
