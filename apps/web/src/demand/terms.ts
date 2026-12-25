import { MAX_SEARCH_TERMS, OTHER_TERM, type LookedForKind } from "./lookedFor";
import { SECTOR_LABELS } from "./taxonomy";

import { EVENT_TOPICS } from "@/events/topics";
import { topicsNamedIn } from "@/events/topicWords";
import {
  FUNDING_KINDS,
  FUNDING_KIND_LABELS,
  FUNDING_SECTORS,
} from "@/funding/contracts";
import { FUNDING_SECTOR_LABELS } from "@/funding/fit";
import { FUNDING_SECTOR_WORDS } from "@/funding/naturalAnswers";
import { skillLabel } from "@/jobs/skillLabels";
import { JOB_SKILL_VOCABULARY } from "@/jobs/skills";
import {
  SEARCH_EMPLOYMENT_TYPES,
  SEARCH_SECTORS,
  SEARCH_WORK_MODES,
  type SearchEmploymentType,
  type SearchSector,
  type SearchWorkMode,
} from "@/queries/searchVocabulary";

// What a search can be counted under when it comes back empty or nearly so:
// a fixed list, built from the lists the site already publishes (job fields
// and skills, event topics, funding kinds and fields). A search is only ever
// reduced to ids on this list. Words that name nothing here are counted under
// `other` and dropped, so a name or an address typed into a search has no way
// into a count. Runs in the browser and on the server.

interface Term {
  readonly id: string;
  readonly label: string;
  readonly named: (text: string) => boolean;
}

/** `node.js` → `node-js`, `c++` → `c-plus-plus`: safe as a stored field name. */
function slug(value: string): string {
  return value
    .toLowerCase()
    .replaceAll("+", " plus ")
    .replaceAll("#", " sharp ")
    .replace(/[^a-z0-9]+/gu, "-")
    .replace(/^-|-$/gu, "");
}

const SECTOR_WORDS: Record<SearchSector, RegExp> = {
  education:
    /\b(?:educat\w*|teach\w*|schools?|tutors?|tutoring|professors?)\b/u,
  healthcare:
    /\b(?:health ?care|medical|nurs(?:e|es|ing)|hospitals?|clinical|dental|pharmac\w*|caregivers?)\b/u,
  public_service: /\b(?:government|public service|civil service|municipal)\b/u,
  arts_culture:
    /\b(?:arts?|artists?|museums?|theat(?:er|re)s?|galler(?:y|ies))\b/u,
  nonprofit_community:
    /\b(?:non-?profits?|charit(?:y|ies)|social work(?:er|ers)?|community)\b/u,
  finance_insurance:
    /\b(?:financ\w*|bank(?:s|ing|er|ers)?|insurance|accounting|accountants?|bookkeep\w*)\b/u,
  professional_services:
    /\b(?:legal|lawyers?|attorneys?|paralegals?|consult(?:ing|ants?)|marketing|human resources)\b/u,
  technology:
    /\b(?:tech|technology|software|developers?|programm(?:er|ers|ing)|coding|cyber ?security|data scien\w*|ai|it support)\b/u,
  manufacturing:
    /\b(?:manufactur\w*|machin(?:ist|ists|ing)|factory|factories|assembl(?:y|er|ers)|fabricat\w*)\b/u,
  construction_trades:
    /\b(?:construction|trades?|electricians?|plumb\w*|carpent\w*|weld(?:er|ers|ing)|roof(?:er|ers|ing)|masonry|hvac)\b/u,
  energy_utilities: /\b(?:energy|solar|utilit(?:y|ies)|wind power)\b/u,
  logistics_transportation:
    /\b(?:logistics|warehous\w*|truck(?:s|ing|er|ers)?|drivers?|driving|deliver(?:y|ies)|shipping)\b/u,
  retail_hospitality_food:
    /\b(?:retail|hospitality|hotels?|restaurants?|cooks?|chefs?|bartend\w*|servers?|baristas?|cashiers?|food)\b/u,
  media:
    /\b(?:media|journalis\w*|reporters?|broadcast\w*|video|photograph\w*|podcast\w*)\b/u,
  training_apprenticeship: /\b(?:training|apprentic\w*|trainees?)\b/u,
};

const WORK_MODE_WORDS: Record<SearchWorkMode, readonly [string, RegExp]> = {
  onsite: ["On-site work", /\b(?:on-?site|in[- ]person)\b/u],
  hybrid: ["Hybrid work", /\bhybrid\b/u],
  remote: ["Remote work", /\b(?:remote|work from home|wfh)\b/u],
};

const EMPLOYMENT_WORDS: Record<
  SearchEmploymentType,
  readonly [string, RegExp]
> = {
  full_time: ["Full-time", /\bfull[- ]?time\b/u],
  part_time: ["Part-time", /\bpart[- ]?time\b/u],
  temporary: ["Temporary", /\b(?:temp|temporary)\b/u],
  seasonal: ["Seasonal", /\b(?:seasonal|summer)\b/u],
  contract: ["Contract", /\b(?:contract|freelance|1099)\b/u],
  internship: ["Internships", /\b(?:interns?|internships?|co-?op)\b/u],
  fellowship: ["Fellowships", /\bfellowships?\b/u],
  per_diem: ["Per diem", /\bper[- ]diem\b/u],
  civil_service: ["Civil service", /\bcivil service\b/u],
};

const FUNDING_KIND_WORDS: Record<(typeof FUNDING_KINDS)[number], RegExp> = {
  grant: /\bgrants?\b/u,
  loan: /\b(?:loans?|lend(?:er|ers|ing)|microloans?)\b/u,
  investment: /\b(?:invest\w*|angels?|venture|vc|seed)\b/u,
  competition: /\b(?:competitions?|contests?|pitch|prizes?)\b/u,
  accelerator: /\baccelerators?\b/u,
  incubator: /\bincubators?\b/u,
  program: /\bprograms?\b/u,
};

const lowered = (pattern: RegExp) => (text: string) =>
  pattern.test(text.toLocaleLowerCase("en-US"));

/** "excel" as "Excel": some product names match only as written. */
function capitalized(text: string): string {
  return text.replace(/(^|\s)(\p{Ll})/gu, (match) => match.toUpperCase());
}

const SECTORS: readonly Term[] = SEARCH_SECTORS.map((sector) => ({
  id: `sector-${slug(sector)}`,
  label: SECTOR_LABELS[sector],
  named: lowered(SECTOR_WORDS[sector]),
}));

/** An organization's field is not a kind of job: "Healthcare", not "Healthcare jobs". */
const ORGANIZATION_SECTORS: readonly Term[] = SECTORS.map((term) => ({
  ...term,
  label: term.label.replace(/ jobs$/u, ""),
}));

const JOB_TERMS: readonly Term[] = [
  ...SECTORS,
  ...SEARCH_WORK_MODES.map((mode) => ({
    id: `work-${slug(mode)}`,
    label: WORK_MODE_WORDS[mode][0],
    named: lowered(WORK_MODE_WORDS[mode][1]),
  })),
  ...SEARCH_EMPLOYMENT_TYPES.map((type) => ({
    id: `type-${slug(type)}`,
    label: EMPLOYMENT_WORDS[type][0],
    named: lowered(EMPLOYMENT_WORDS[type][1]),
  })),
  {
    id: "entry-level",
    label: "Entry level",
    named: lowered(/\b(?:entry[- ]level|junior|no experience)\b/u),
  },
  {
    id: "no-degree",
    label: "No degree needed",
    named: lowered(/\b(?:no degree|without a degree)\b/u),
  },
  ...JOB_SKILL_VOCABULARY.map(({ tag, pattern }) => ({
    id: `skill-${slug(tag)}`,
    label: skillLabel(tag),
    named: (text: string) =>
      pattern.test(text) ||
      pattern.test(capitalized(text)) ||
      pattern.test(text.toLocaleUpperCase("en-US")),
  })),
];

const EVENT_TERMS: readonly Term[] = EVENT_TOPICS.map((topic) => ({
  id: `topic-${topic.slug}`,
  label: `${topic.label} events`.replace(/ events events$/u, " events"),
  named: (text: string) => topicsNamedIn(text).includes(topic.slug),
}));

const FUNDING_TERMS: readonly Term[] = [
  ...FUNDING_KINDS.map((kind) => ({
    id: `kind-${kind}`,
    label: `${FUNDING_KIND_LABELS[kind]}s`,
    named: lowered(FUNDING_KIND_WORDS[kind]),
  })),
  ...FUNDING_SECTORS.filter((sector) => sector !== "other").map((sector) => ({
    id: `field-${sector}`,
    label: FUNDING_SECTOR_LABELS[sector],
    named: (text: string) =>
      FUNDING_SECTOR_WORDS.some(
        ([pattern, named]) => named === sector && lowered(pattern)(text),
      ),
  })),
];

const TERMS: Record<LookedForKind, readonly Term[]> = {
  job: JOB_TERMS,
  event: EVENT_TERMS,
  funding: FUNDING_TERMS,
  organization: ORGANIZATION_SECTORS,
  any: [...JOB_TERMS, ...EVENT_TERMS],
};

const LABELS: Record<LookedForKind, ReadonlyMap<string, string>> = {
  job: labelsOf("job"),
  event: labelsOf("event"),
  funding: labelsOf("funding"),
  organization: labelsOf("organization"),
  any: labelsOf("any"),
};

function labelsOf(kind: LookedForKind): ReadonlyMap<string, string> {
  return new Map(TERMS[kind].map(({ id, label }) => [id, label]));
}

/** A listed term's name in words, or null when the id isn't on the list. */
export function termLabel(kind: LookedForKind, id: string): string | null {
  return LABELS[kind].get(id) ?? null;
}

/** Every id a kind can be counted under, `other` aside. */
export function termIds(kind: LookedForKind): readonly string[] {
  return [...LABELS[kind].keys()];
}

/**
 * The listed terms a search named, or `other`. Skills come after broader
 * fields, so a cut at MAX_SEARCH_TERMS keeps the fields.
 */
export function termsNamedIn(
  kind: LookedForKind,
  text: string,
  /** Ids from typed filters, such as `sector-healthcare`; unlisted ones go. */
  chosen: readonly string[] = [],
): string[] {
  const named = TERMS[kind].filter(({ named }) => named(text));
  const ids = new Set([
    ...chosen.filter((id) => LABELS[kind].has(id)),
    ...named.map(({ id }) => id),
  ]);
  return ids.size ? [...ids].slice(0, MAX_SEARCH_TERMS) : [OTHER_TERM];
}

/** The id a typed filter's value is counted under: `("sector", "arts_culture")`. */
export function filterTerm(
  group: "sector" | "work" | "type" | "topic" | "kind" | "skill",
  value: string,
): string {
  return `${group}-${slug(value)}`;
}
