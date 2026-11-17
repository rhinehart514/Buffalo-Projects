import type { FACT_WORK_MODES } from "./schema";
import { plainText } from "./statedEmploymentType";

type StatedMode = (typeof FACT_WORK_MODES)[number];

/**
 * Where a posting says the work happens, in its own words, with the words. It
 * reads only explicit statements: a labeled field ("Work Arrangement:
 * Onsite", "Telecommuting allowed? No"), a title segment that names the
 * arrangement ("Citrix Architect - On-Site"), the employer's own LinkedIn
 * workplace tag ("#LI-Hybrid"), or a sentence about this role ("This position
 * is fully onsite", "This is a hybrid role", "is hiring a full-time remote
 * Call Center Supervisor").
 *
 * It never guesses. An address is not a statement that the work is on site,
 * an option is not an arrangement ("hybrid work arrangement available",
 * "may be eligible for remote work"), and perks or duties that mention a
 * place ("onsite parking", "remote kiosks") say nothing about the role. A
 * posting that states two different arrangements states none.
 */
export interface StatedWorkMode {
  value: StatedMode;
  /** The words that state it, as the posting has them. */
  quote: string;
}

const MODE = String.raw`(fully\s+remote|remote|hybrid(?:[\s/-]+remote)?|on[\s-]?site|in[\s-]office|in[\s-]person)`;
const ROLE_NOUN = String.raw`(?:position|role|job|opportunity|opening)`;
const DEGREE = String.raw`(?:(?:fully|100%|completely|entirely|primarily|a)\s+)?`;

function modeOf(word: string | undefined): StatedMode | null {
  const lower = (word ?? "").toLowerCase().replace(/[\s/-]+/gu, " ");
  if (lower === "remote" || lower === "fully remote") {
    return "remote";
  }
  if (lower.startsWith("hybrid")) {
    return "hybrid";
  }
  return lower === "on site" ||
    lower === "onsite" ||
    lower === "in office" ||
    lower === "in person"
    ? "onsite"
    : null;
}

/**
 * Field labels whose value is the work arrangement, after a colon or on the
 * next line (KeyBank's "Work Location Category" heading over "Hybrid (3+
 * days)"). The value must begin with a mode word: "Work Arrangement:
 * Flexible" states nothing.
 */
const LABELED = new RegExp(
  String.raw`\b(?:work\s+arrangement|workplace\s+type|work\s*place\s+type|remote\s+type|work\s+model|work\s+mode|work\s+location\s+(?:type|category)|work\s+setting|location\s+type)(?:\s*[:\-–]\s*|[ \t]*\n\s*)${MODE}\b[^\n.;|]{0,40}`,
  "giu",
);

/**
 * New York State vacancies answer "Telecommuting allowed?" for each role. A
 * "No" states the work is done at the work site; a "Yes" says only that
 * telecommuting may be approved, which is not an arrangement.
 */
const NO_TELECOMMUTING =
  /\btelecommuting\s+allowed\??\s*[:\-–]?\s*no\b(?![ \t-]*\w)/giu;

/** The employer's LinkedIn workplace tag. */
const LINKEDIN_TAG = /#LI-(Remote|Hybrid|On-?site)\b/giu;

/** Sentences about this role. Each match's first group is the mode. */
const STATEMENTS = [
  // "This position is fully onsite", "This role will be hybrid", "The
  // position is remote".
  new RegExp(
    String.raw`\b(?:this|the)\s+${ROLE_NOUN}\s+(?:is|will\s+be)\s+${DEGREE}${MODE}\b(?![\s-]*(?:or|and|\/|to)\b)`,
    "giu",
  ),
  // "This is a hybrid role", "This is a fully remote position".
  new RegExp(
    String.raw`\bthis\s+is\s+(?:an?\s+)?(?:(?:fully|100%|completely|full[\s-]time|part[\s-]time)\s+)?${MODE}\s+${ROLE_NOUN}\b`,
    "giu",
  ),
  // "This hybrid role", "In this on-site position".
  new RegExp(
    String.raw`\bthis\s+(?:(?:fully|100%|full[\s-]time|part[\s-]time)\s+)?${MODE}\s+${ROLE_NOUN}\b`,
    "giu",
  ),
  // "This position qualifies for a hybrid remote work arrangement".
  new RegExp(
    String.raw`\b(?:this|the)\s+${ROLE_NOUN}\s+qualifies\s+for\s+an?\s+${MODE}\b`,
    "giu",
  ),
  // "is hiring a full-time remote Call Center Supervisor", "seeks a hybrid
  // Data Analyst". Lowercase only: in "seeking a Hybrid Clinical & Community
  // Pharmacist" the word is part of the title. "remote-sensing" is not a mode.
  new RegExp(
    String.raw`\b(?:is\s+hiring|seek(?:s|ing)|is\s+looking\s+for|to\s+hire)\s+an?\s+(?:(?:full|part)[\s-]time\s+)?(fully\s+remote|remote|hybrid|on[\s-]?site)(?![\s-]*(?:or|and|\/|to|sensing|monitoring|access|support|kiosks?)\b)(?=\s+[A-Za-z])`,
    "gu",
  ),
  // "will be required to work a hybrid work schedule", "required to work
  // onsite".
  new RegExp(
    String.raw`\b(?:required|expected|able)\s+to\s+work\s+(?:an?\s+)?${DEGREE}${MODE}\b`,
    "giu",
  ),
  // "This role can be done 100% remotely", "can be performed fully remote".
  new RegExp(
    String.raw`\b(?:this|the)\s+${ROLE_NOUN}\s+(?:can|will)\s+be\s+(?:done|performed|worked)\s+(?:100%|fully|entirely|completely)\s+(remote)(?:ly)?\b`,
    "giu",
  ),
  // "Position is on-site and not eligible for remote work", a line that
  // opens with the role noun.
  new RegExp(
    String.raw`^\s*${ROLE_NOUN}\s+is\s+${DEGREE}${MODE}\b(?![\s-]*(?:or|\/|to)\b)`,
    "gimu",
  ),
  // "This position is expected to be an onsite position", "This is a
  // full-time, in-office position".
  new RegExp(
    String.raw`\b(?:this|the)\s+${ROLE_NOUN}\s+is\s+expected\s+to\s+be\s+an?\s+${MODE}\s+${ROLE_NOUN}\b`,
    "giu",
  ),
  new RegExp(
    String.raw`\bthis\s+is\s+an?\s+(?:full|part)[\s-]time,\s+${MODE}\s+${ROLE_NOUN}\b`,
    "giu",
  ),
  // "follows a hybrid work arrangement requiring three days per week onsite".
  new RegExp(
    String.raw`\bfollows\s+an?\s+(hybrid)\s+work\s+arrangement\b`,
    "giu",
  ),
];

/**
 * A "Location:" field that names the arrangement: "Location: Hybrid In
 * Cleveland OH", "Location: Buffalo, NY (Hybrid Remote)", "Location: Remote".
 */
const LOCATION_FIELD = new RegExp(
  String.raw`\blocation\s*:\s*(?:[^\n(:]{0,60}\(\s*)?${MODE}(?=\s*\)|\s*$|\s+(?:in|at|based|-|–)\s|\s*,)[^\n.;|)]{0,60}\)?`,
  "gimu",
);

/**
 * A line that opens with the arrangement: "Hybrid: 3 days onsite / 2 days
 * remote", "Hybrid 3 days - Buffalo or Cleveland area", "Remote - US".
 */
const LINE_OPENER = new RegExp(
  String.raw`^[\s>*•-]*(fully\s+remote|remote|hybrid|on[\s-]?site)(?:\s*[:–—-]\s*|(?<=hybrid)\s+\d+\s+days?\b)[^\n]{0,80}`,
  "gimu",
);

/**
 * "In office 2 days per week", "onsite Monday - Thursday. Fridays are an
 * optional work from home day" or "remote three days a week" is a split
 * schedule, not an on-site or remote role.
 */
const PART_WEEK =
  /\b(?:\d|one|two|three|four)\s*(?:days?|x)\b|\b(?:per|a)\s+week\b|\b(?:mondays?|tuesdays?|wednesdays?|thursdays?|fridays?)\b|\bwork(?:ing)?\s+from\s+home\b|\btelework|\btelecommut/iu;

/** "A hybrid role combining sales and service" mixes duties, not places. */
const MIXED_DUTIES =
  /^[^.\n():]{0,50}\b(?:combin\w*|blend\w*|mix\w*|between|clinical|duties|responsibilit\w*)\b|^\s+of\b/iu;

function mixedDuties(text: string, match: RegExpMatchArray): boolean {
  // Read on from the mode word itself, not the end of a longer match.
  const end =
    (match.index ?? 0) +
    match[0].indexOf(match[1] ?? "") +
    (match[1] ?? "").length;
  return MIXED_DUTIES.test(text.slice(end, end + 80));
}

function partWeek(text: string, match: RegExpMatchArray): boolean {
  const end = (match.index ?? 0) + match[0].length;
  return PART_WEEK.test(match[0] + text.slice(end, end + 100));
}

/** A mode word anywhere in the text, other tags included. */
const ANY_MODE =
  /\b(fully\s+remote|remote|hybrid|on[\s-]?site|in[\s-]office)\b/giu;

/**
 * Employers paste one LinkedIn tag across many postings; KeyBank tags a role
 * "#LI-Remote" whose text says it is hybrid near an office. A tag counts
 * only when the text names no other arrangement anywhere.
 */
function tagContradicted(text: string, mode: StatedMode): boolean {
  for (const match of text.matchAll(ANY_MODE)) {
    const other = modeOf(match[1]);
    if (other && other !== mode) {
      return true;
    }
  }
  return false;
}

/** A title segment naming the arrangement: "Citrix Architect - On-Site", "Analyst (Remote)". */
const TITLE_MODE = new RegExp(
  String.raw`[\-–—(\[|/,]\s*${MODE}\s*(?=$|[)\]\-–—/,|])`,
  "giu",
);

function collect(
  text: string,
  patterns: readonly RegExp[],
  found: Map<StatedMode, string>,
): void {
  for (const pattern of patterns) {
    for (const match of text.matchAll(pattern)) {
      const mode = modeOf(match[1]);
      if (
        mode &&
        !found.has(mode) &&
        !(mode !== "hybrid" && partWeek(text, match)) &&
        !(mode === "hybrid" && mixedDuties(text, match)) &&
        !(pattern === LINKEDIN_TAG && tagContradicted(text, mode))
      ) {
        found.set(mode, match[0].replace(/\s+/gu, " ").trim());
      }
    }
  }
}

function single(found: Map<StatedMode, string>): StatedWorkMode | null {
  const [only] = found;
  return found.size === 1 && only ? { value: only[0], quote: only[1] } : null;
}

function labeledMode(text: string): StatedWorkMode | null {
  const found = new Map<StatedMode, string>();
  for (const match of text.matchAll(LABELED)) {
    const mode = modeOf(match[1]);
    if (mode && !found.has(mode)) {
      found.set(mode, match[0].replace(/\s+/gu, " ").trim());
    }
  }
  for (const match of text.matchAll(NO_TELECOMMUTING)) {
    if (!found.has("onsite")) {
      found.set("onsite", match[0].replace(/\s+/gu, " ").trim());
    }
  }
  return single(found);
}

function statementModes(text: string): Map<StatedMode, string> {
  const found = new Map<StatedMode, string>();
  collect(
    text,
    [LINKEDIN_TAG, LOCATION_FIELD, LINE_OPENER, ...STATEMENTS],
    found,
  );
  return found;
}

function titleMode(title: string): StatedWorkMode | null {
  const found = new Map<StatedMode, string>();
  for (const match of title.matchAll(TITLE_MODE)) {
    const mode = modeOf(match[1]);
    if (mode) {
      found.set(mode, title.trim());
    }
  }
  return single(found);
}

/**
 * The arrangement the posting states, or null when it states none or
 * contradicts itself. A labeled field outranks the title and prose.
 */
export function statedWorkMode(
  title: string | null | undefined,
  description: string | null | undefined,
): StatedWorkMode | null {
  const text = plainText(description ?? "");
  const labeled = labeledMode(text);
  if (labeled) {
    return labeled;
  }
  const fromTitle = title ? titleMode(plainText(title)) : null;
  const fromText = statementModes(text);
  if (fromTitle) {
    fromText.delete(fromTitle.value);
    return fromText.size === 0 ? fromTitle : null;
  }
  return single(fromText);
}
