import {
  STATED_EMPLOYMENT_TYPES,
  type BENEFITS,
  type DEGREE_LEVELS,
  type JobFacts,
  type LICENSES,
  type SHIFTS,
} from "./schema";
import { plainText, statedEmploymentType } from "./statedEmploymentType";
import { statedWorkMode } from "./statedWorkMode";

/**
 * What a posting states about the job in its own words, read by code. Each
 * statement carries the words that state it, and a statement whose words are
 * not in the posting is dropped (`quotedIn`). Nothing here infers: an
 * address is not a work mode, a shift differential is not a shift, a
 * license someone "prefers" is not a requirement, and a degree that
 * experience can replace is not a required degree.
 *
 * Every reader works line by line on the published Markdown, and knows the
 * section a line sits under (requirements, preferred, benefits), because
 * "Bachelor's degree" under "Required Qualifications" is a requirement and
 * "dental" under "Benefits" is an offer.
 */

export type Shift = (typeof SHIFTS)[number];
export type License = (typeof LICENSES)[number];
export type DegreeLevel = (typeof DEGREE_LEVELS)[number];
export type Benefit = (typeof BENEFITS)[number];
type StatedEmploymentType = (typeof STATED_EMPLOYMENT_TYPES)[number];

/** How each value reads on a job page and in structured data. */
export const SHIFT_LABELS: Record<Shift, string> = {
  day: "Day shift",
  evening: "Evening shift",
  night: "Night shift",
  weekend: "Weekends",
  rotating: "Rotating shifts",
  on_call: "On call",
};

export const LICENSE_LABELS: Record<License, string> = {
  rn: "RN license",
  lpn: "LPN license",
  np: "Nurse practitioner license",
  cna: "CNA certification",
  hha: "Home health aide certification",
  cdl: "CDL",
  drivers_license: "Driver's license",
  teaching_certification: "Teaching certification",
  bls: "BLS certification",
  acls: "ACLS certification",
  pals: "PALS certification",
  cpr: "CPR certification",
  emt: "EMT certification",
  paramedic: "Paramedic certification",
  pharmacist: "Pharmacist license",
  pharmacy_technician: "Pharmacy technician certification",
  physician: "Medical license",
  physician_assistant: "Physician assistant license",
  social_work: "Social work license",
  mental_health: "Mental health counselor license",
  physical_therapist: "Physical therapist license",
  occupational_therapist: "Occupational therapist license",
  speech_language: "Speech-language pathologist license",
  respiratory_therapist: "Respiratory therapist license",
  radiologic_technologist: "Radiologic technologist license",
  cpa: "CPA",
  professional_engineer: "PE license",
  security_guard: "Security guard license",
  forklift: "Forklift certification",
  food_safety: "Food safety certification",
  attorney: "Bar admission",
  insurance_license: "Insurance license",
  finra: "FINRA license",
  medical_technologist: "Clinical laboratory license",
};

export const BENEFIT_LABELS: Record<Benefit, string> = {
  health: "Health insurance",
  dental: "Dental",
  vision: "Vision",
  retirement: "Retirement plan",
  pto: "Paid time off",
  tuition: "Tuition assistance",
  life_insurance: "Life insurance",
  disability: "Disability insurance",
  parental_leave: "Parental leave",
};

/** What a posting states, and the words it was read from. */
export type StatementRow = readonly [
  label: string,
  value: string,
  quotes: readonly (string | null)[],
];

/**
 * The published statements as job-page rows, only the ones the posting
 * makes. `shown` holds the kinds a labelled posting line already shows
 * ("Shift: Nights" from `postingDistinctions`), so a fact is not said twice.
 */
export function statementRows(
  facts: Pick<
    JobFacts,
    | "shifts"
    | "hoursPerWeek"
    | "licenses"
    | "entryLevel"
    | "benefits"
    | "signOnBonus"
  >,
  shown: ReadonlySet<string> = new Set(),
): StatementRow[] {
  const rows: StatementRow[] = [];
  if (facts.shifts.length && !shown.has("shift")) {
    rows.push([
      "Shift",
      facts.shifts.map((shift) => SHIFT_LABELS[shift.value]).join(", "),
      facts.shifts.map((shift) => shift.quote),
    ]);
  }
  const hours = facts.hoursPerWeek?.value;
  if (hours && !shown.has("hours")) {
    rows.push([
      "Weekly hours",
      hours.min === hours.max ? `${hours.min}` : `${hours.min}–${hours.max}`,
      [facts.hoursPerWeek?.quote ?? null],
    ]);
  }
  if (facts.entryLevel) {
    rows.push(["Entry level", "Yes", [facts.entryLevel.quote]]);
  }
  if (facts.licenses.length) {
    rows.push([
      "Required license",
      facts.licenses.map((license) => LICENSE_LABELS[license.value]).join(", "),
      facts.licenses.map((license) => license.quote),
    ]);
  }
  if (facts.benefits.length) {
    rows.push([
      "Benefits listed",
      facts.benefits.map((benefit) => BENEFIT_LABELS[benefit.value]).join(", "),
      facts.benefits.map((benefit) => benefit.quote),
    ]);
  }
  const bonus = facts.signOnBonus?.value;
  if (bonus) {
    rows.push([
      "Sign-on bonus",
      `${bonus.upTo ? "Up to " : ""}$${bonus.amount.toLocaleString("en-US")}`,
      [facts.signOnBonus?.quote ?? null],
    ]);
  }
  return rows;
}

/** The facts this module reads, as they are stored on a job. */
export type StatementFacts = Pick<
  JobFacts,
  | "employmentType"
  | "shifts"
  | "hoursPerWeek"
  | "licenses"
  | "entryLevel"
  | "requiredDegree"
  | "union"
  | "benefits"
  | "signOnBonus"
>;
export type StatementField = keyof StatementFacts;

export const STATEMENT_FIELDS = [
  "employmentType",
  "shifts",
  "hoursPerWeek",
  "licenses",
  "entryLevel",
  "requiredDegree",
  "union",
  "benefits",
  "signOnBonus",
] as const satisfies readonly StatementField[];

/**
 * Which statements are published. A field is published only while its
 * precision is at least 95% on the held-out labeled postings, the ones
 * labeled after the readers were frozen (`runStatementEval` in
 * `factsEval.ts`); `evalFloors.ts` fails the eval when a published field
 * drops below that. A gated field is still read and scored, never stored.
 *
 * Gated on 2026-11-17 (held-out precision):
 * - employmentType, 93% (14 of 15): a Workday posting whose "Time Type: Full
 *   time" sits beside a temporary appointment. The hiring-system field
 *   `employmentType` still comes from the same reader, as before.
 * - requiredDegree, 89% (17 of 19): "may be required", and a degree that 15
 *   years of experience can replace several lines away.
 * - union, 25% (1 of 4): "Some jobs are covered by a collective bargaining
 *   agreement" is benefits boilerplate, not this job.
 */
export const PUBLISHED_STATEMENTS: Record<StatementField, boolean> = {
  employmentType: false,
  shifts: true,
  hoursPerWeek: true,
  licenses: true,
  entryLevel: true,
  requiredDegree: false,
  union: false,
  benefits: true,
  signOnBonus: true,
};

export const NO_STATEMENTS: StatementFacts = {
  employmentType: null,
  shifts: [],
  hoursPerWeek: null,
  licenses: [],
  entryLevel: null,
  requiredDegree: null,
  union: null,
  benefits: [],
  signOnBonus: null,
};

/** Text as a reader compares it: no Markdown or HTML markup, one space between words. */
function comparable(text: string): string {
  return plainText(text)
    .replace(/\]\([^)\s]*\)/gu, "]")
    .replace(/\bhttps?:\/\/\S+/gu, " ")
    .replace(/[[\]]/gu, "")
    .replace(/\\([\\`*_{}[\]()#+\-.!|])/gu, "$1")
    .replace(/[#>`]/gu, "")
    .replace(/&#x?[0-9a-f]+;/giu, " ")
    .replace(/\s+/gu, " ")
    .trim();
}

/**
 * True when the quote is in one of the texts word for word: the same
 * characters in the same order, ignoring Markdown markup and line breaks.
 */
export function quotedIn(
  quote: string,
  ...texts: readonly (string | null | undefined)[]
): boolean {
  const wanted = comparable(quote);
  return (
    wanted.length > 0 &&
    texts.some((text) => text != null && comparable(text).includes(wanted))
  );
}

type Section = "requirements" | "preferred" | "benefits" | "other";

interface Line {
  /** The line as a reader sees it: no list marker, emphasis, or heading mark. */
  text: string;
  section: Section;
  /** The heading the line sits under, lowercased. */
  heading: string;
  /** The next line with words, for a label whose value sits below it. */
  next: string | null;
}

const PREFERRED_HEADING =
  /\b(?:preferred|desired|nice[\s-]to[\s-]have|bonus\s+points|a\s+plus|ideal(?:ly)?|additional\s+(?:qualifications|skills))\b/iu;
const REQUIREMENT_HEADING =
  /\b(?:qualifications?|requirements?|required|requisites?|minimum|basic|must[\s-]haves?|what\s+you(?:'|’)?(?:ll)?\s+(?:need|bring)|what\s+you\s+have|who\s+you\s+are|education|licens\w*|certifications?|credentials?|experience)\b/iu;
const BENEFITS_HEADING =
  /\b(?:benefits?|perks|what\s+we\s+offer|we\s+offer|total\s+rewards|why\s+(?:join|work|you(?:'|’)ll\s+love)|compensation\s+(?:and|&)\s+benefits|(?:how\s+)?we\s+care\s+for\s+you|rewards|what\s+you(?:'|’)?ll\s+get|what\s+you\s+get|in\s+it\s+for\s+you)\b/iu;

function sectionOf(heading: string): Section {
  if (BENEFITS_HEADING.test(heading)) {
    return "benefits";
  }
  if (PREFERRED_HEADING.test(heading)) {
    return "preferred";
  }
  return REQUIREMENT_HEADING.test(heading) ? "requirements" : "other";
}

/** A Markdown line as plain words. */
function cleanLine(line: string): string {
  return comparable(line.replace(/^\s*(?:[*+•·-]|\d{1,2}[.)])\s+/u, ""));
}

/**
 * A heading: a Markdown heading, a line that is all bold, or a short line
 * ending in a colon with nothing after it.
 */
function headingOf(raw: string): string | null {
  const trimmed = raw.trim();
  const text = cleanLine(trimmed);
  if (!text || text.length > 80) {
    return null;
  }
  if (/^#{1,6}\s/u.test(trimmed)) {
    return text;
  }
  if (/^(?:\*\*|__)[^*_]+(?:\*\*|__):?$/u.test(trimmed)) {
    return text;
  }
  return /^[A-Z][^.!?]{0,60}:$/u.test(text) ? text : null;
}

export function postingLines(markdown: string): Line[] {
  const raw = markdown.split("\n").filter((line) => line.trim());
  const lines: Line[] = [];
  let heading = "";
  let section: Section = "other";
  for (const [index, line] of raw.entries()) {
    const found = headingOf(line);
    if (found) {
      heading = found.toLowerCase();
      section = sectionOf(found);
    }
    const nextRaw = raw[index + 1];
    lines.push({
      text: cleanLine(line),
      section: found ? "other" : section,
      heading,
      next: nextRaw === undefined ? null : cleanLine(nextRaw),
    });
  }
  return lines;
}

/** A quote of at most `max` characters around a match, cut at word edges. */
function around(text: string, start: number, end: number, max = 160): string {
  if (text.length <= max) {
    return text;
  }
  const room = Math.max(0, max - (end - start));
  let from = Math.max(0, start - Math.floor(room / 2));
  let to = Math.min(text.length, end + Math.ceil(room / 2));
  if (from > 0) {
    const space = text.indexOf(" ", from);
    from = space >= 0 && space < start ? space + 1 : from;
  }
  if (to < text.length) {
    const space = text.lastIndexOf(" ", to);
    to = space > end ? space : to;
  }
  return text.slice(from, to).trim();
}

interface Found<T> {
  value: T;
  quote: string;
}

function described<T>(found: Found<T>) {
  return {
    value: found.value,
    quote: found.quote,
    origin: "description" as const,
  };
}

function addOnce<T>(list: Found<T>[], value: T, quote: string): void {
  if (!list.some((item) => item.value === value)) {
    list.push({ value, quote });
  }
}

/** Pay or a premium for a shift is not the job's shift. */
const SHIFT_PAY = /differential|premium|\$|\bper\s+hour\b|\bbonus\b/iu;
const SHIFT_WORDS: readonly [RegExp, Shift][] = [
  [
    /\b(?:1st|first|day)\s+shift\b|\bdays?\b(?!\s+(?:per|a|each|off|of|in|on|onsite|remote|prior|notice|after|before|from|within|week|weekly))/iu,
    "day",
  ],
  [
    /\b(?:2nd|second|evening|afternoon|swing)\s+shift\b|\bevenings?\b/iu,
    "evening",
  ],
  [
    /\b(?:3rd|third|night|overnight|graveyard)\s+shift\b|\bnights?\b|\bovernights?\b/iu,
    "night",
  ],
  [/\bweekends?\b/iu, "weekend"],
  [/\brotat(?:ing|ion|e)\b/iu, "rotating"],
  [/\bon[\s-]call\b/iu, "on_call"],
];

const ORDINAL_SHIFTS =
  /\b((?:1st|2nd|3rd|first|second|third)(?:\s*(?:&|and|\/|,|or)\s*(?:1st|2nd|3rd|first|second|third))*)\s+shifts?\b/giu;
const ORDINAL: ReadonlyMap<string, Shift> = new Map([
  ["1st", "day"],
  ["first", "day"],
  ["2nd", "evening"],
  ["second", "evening"],
  ["3rd", "night"],
  ["third", "night"],
]);

/** Shift words in a schedule value: "First Shift (United States of America)", "Nights", "2nd/3rd shift". */
function shiftsIn(value: string): Shift[] {
  const shifts = new Set(
    SHIFT_WORDS.filter(([pattern]) => pattern.test(value)).map(
      ([, shift]) => shift,
    ),
  );
  for (const match of value.matchAll(ORDINAL_SHIFTS)) {
    for (const word of (match[1] ?? "").toLowerCase().split(/[^a-z0-9]+/u)) {
      const shift = ORDINAL.get(word);
      if (shift) {
        shifts.add(shift);
      }
    }
  }
  return SHIFT_WORDS.map(([, shift]) => shift).filter((shift) =>
    shifts.has(shift),
  );
}

const CLOCK =
  /\b(\d{1,2})(?::?(\d{2}))?\s*([ap])\.?m?\.?\s*(?:-|–|—|to)\s*(\d{1,2})(?::?(\d{2}))?\s*([ap])\.?m?\.?/iu;

/** "6:35am-2:35pm" is a day shift; "2:35pm-10:35pm" evening; "10:35pm-6:35am" night. */
function shiftOfClock(value: string): Shift | null {
  const match = CLOCK.exec(value);
  if (!match) {
    return null;
  }
  const hour = Number(match[1]) % 12;
  const start = hour + (match[3]?.toLowerCase() === "p" ? 12 : 0);
  if (start >= 5 && start < 12) {
    return "day";
  }
  if (start >= 12 && start < 18) {
    return "evening";
  }
  return "night";
}

const SCHEDULE_LABEL =
  /^(?:shift(?:\s+(?:type|details|schedule|hours))?|schedule|work\s+schedule|work\s+hours|hours(?:\s+of\s+work)?|shift\s*\/\s*schedule|schedule\s*\/\s*shift|working\s+hours)\s*:\s*(.*)$/iu;
/** Schedule values that name a place or an arrangement, not a shift. */
const NOT_A_SHIFT = /\b(?:onsite|on-site|hybrid|remote|in[\s-]office)\b/iu;

/** "Must be able to work evenings, weekends and holidays", "weekend availability required". */
const AVAILABILITY =
  /\b(?:(?:must|will)\s+be\s+(?:able|available|willing)\s+to\s+work|(?:required|expected)\s+to\s+work|availability\s+to\s+work|ability\s+to\s+work|requires?\s+working|includes?\s+working)\b([^.;]{0,90})/iu;
const REQUIRED_AVAILABILITY =
  /\b(weekends?|nights?|evenings?|overnights?|rotating\s+shifts?)\s+(?:availability\s+|work\s+)?(?:is\s+|are\s+)?(?:required|mandatory|a\s+must)\b/iu;
/** "This is a night shift position", "This position works 2nd shift". */
const SHIFT_SENTENCE =
  /\b(?:this|the)\s+(?:position|role|job|opening)\s+(?:is\s+(?:an?\s+)?|works?\s+(?:the\s+)?|will\s+work\s+(?:the\s+)?)((?:1st|2nd|3rd|first|second|third|day|evening|night|overnight|weekend|rotating)\s+shift)/iu;
const SCHEDULE_HEADING =
  /^(?:shift(?:\s+(?:details|schedule|information|availability))?|schedule|work\s+schedule|availability(?:\s+requirements?)?(?:\s+for\s+this\s+(?:role|position))?|shifts\s+available|hours)\s*:?$/iu;
/** "Full-time and part-time shifts available (Day, Evening, and Overnight)". */
const SHIFTS_AVAILABLE = /\bshifts?\s+available\s*\(([^)]{3,60})\)/iu;
/** Overtime or an occasional need is not the job's shift. */
const SHIFT_MAYBE =
  /\b(?:overtime|possible|possibly|occasional\w*|as\s+needed|if\s+needed|when\s+necessary|as\s+required|may\s+(?:be\s+)?(?:required|need))\b/iu;
const ROTATING = /\brotating\s+(?:shifts?|schedule|weekends?)\b/iu;
const ON_CALL_FIELD = /\bon[\s-]call\s+required\s*:?\s*yes\b/iu;
const TITLE_SHIFT =
  /(?:^|[\s([\-–—/,|])((?:(?:1st|2nd|3rd|first|second|third)(?:\s*(?:&|and|\/|,|or)\s*(?:1st|2nd|3rd|first|second|third))*|day|evening|night|overnight|weekend|rotating)\s+shifts?|days|nights|evenings|overnights?|weekends?)(?=$|[\s)\]\-–—/,|:])/giu;

function readShifts(title: string, lines: readonly Line[]): Found<Shift>[] {
  const found: Found<Shift>[] = [];
  for (const match of title.matchAll(TITLE_SHIFT)) {
    for (const shift of shiftsIn(match[1] ?? "")) {
      addOnce(found, shift, title.trim());
    }
  }
  for (const line of lines) {
    if (
      SHIFT_PAY.test(line.text) ||
      SHIFT_MAYBE.test(line.text) ||
      line.section === "benefits"
    ) {
      continue;
    }
    // A short value under a schedule heading: "Shift details" over "Days",
    // "Evenings"; "Availability Requirement for this role:" over "Morning,
    // afternoon, evening (includes weekends)".
    if (
      SCHEDULE_HEADING.test(line.heading) &&
      line.text.length <= 80 &&
      !SCHEDULE_HEADING.test(line.text)
    ) {
      for (const shift of shiftsIn(
        line.text.replace(/\bmornings?\b/giu, "days"),
      )) {
        addOnce(found, shift, line.text);
      }
      continue;
    }
    const available = SHIFTS_AVAILABLE.exec(line.text);
    if (available?.[1]) {
      for (const shift of shiftsIn(available[1])) {
        addOnce(
          found,
          shift,
          around(
            line.text,
            available.index,
            available.index + available[0].length,
          ),
        );
      }
    }
    const label = SCHEDULE_LABEL.exec(line.text);
    if (label) {
      const own = (label[1] ?? "").trim();
      const value = own || line.next || "";
      const quote = own ? line.text : `${line.text} ${value}`;
      if (value && !NOT_A_SHIFT.test(value) && !SHIFT_PAY.test(value)) {
        const shifts = shiftsIn(value);
        const clock = shifts.length === 0 ? shiftOfClock(value) : null;
        for (const shift of clock ? [clock] : shifts) {
          addOnce(found, shift, around(quote, 0, quote.length));
        }
      }
      continue;
    }
    for (const pattern of [
      AVAILABILITY,
      REQUIRED_AVAILABILITY,
      SHIFT_SENTENCE,
    ]) {
      const match = pattern.exec(line.text);
      if (match?.[1]) {
        // "Ability to work day to day" names no shift; only a shift sentence names days.
        const shifts = shiftsIn(match[1]).filter(
          (shift) => pattern === SHIFT_SENTENCE || shift !== "day",
        );
        for (const shift of shifts) {
          addOnce(
            found,
            shift,
            around(line.text, match.index, match.index + match[0].length),
          );
        }
      }
    }
    const rotating = ROTATING.exec(line.text);
    if (rotating) {
      addOnce(
        found,
        "rotating",
        around(line.text, rotating.index, rotating.index + rotating[0].length),
      );
    }
    const onCall = ON_CALL_FIELD.exec(line.text);
    if (onCall) {
      addOnce(found, "on_call", onCall[0]);
    }
  }
  return found;
}

const HOURS_LABEL =
  /^(?:weekly\s+hours|hours\s+per\s+week|scheduled\s+(?:weekly\s+)?hours|standard\s+hours|hours\/week)\s*:\s*(.*)$/iu;
const HOURS_PER_WEEK =
  /\b(\d{1,2}(?:\.\d{1,2})?)(?:\s*(?:-|–|to)\s*(\d{1,2}(?:\.\d{1,2})?))?\s*(?:hours|hrs\.?)\s*(?:per|a|each|\/)\s*(?:week|wk)\b/iu;
/** Eligibility rules and PTO accrual mention hours that are not this job's. */
const NOT_THIS_JOB_HOURS =
  /\b(?:eligib\w*|benefits?|at\s+least|minimum\s+of|more\s+than|or\s+more|accru\w*|paid\s+time|pto|vacation|employees\s+who|up\s+to|supervision|overtime)\b/iu;

function hoursOf(low: string, high: string | undefined) {
  const min = Number(low);
  const max = high === undefined ? min : Number(high);
  return min > 0 && max >= min && max <= 80 ? { min, max } : null;
}

function readHours(
  lines: readonly Line[],
): Found<{ min: number; max: number }> | null {
  for (const line of lines) {
    const label = HOURS_LABEL.exec(line.text);
    if (label) {
      const own = (label[1] ?? "").trim();
      const value = own || line.next || "";
      const number =
        /^(\d{1,2}(?:\.\d{1,2})?)(?:\s*(?:-|–|to)\s*(\d{1,2}(?:\.\d{1,2})?))?\b/u.exec(
          value,
        );
      const hours = number ? hoursOf(number[1] ?? "", number[2]) : null;
      if (hours) {
        return {
          value: hours,
          quote: own ? line.text : `${line.text} ${value}`,
        };
      }
    }
  }
  const found = new Map<string, Found<{ min: number; max: number }>>();
  for (const line of lines) {
    if (line.section === "benefits" || NOT_THIS_JOB_HOURS.test(line.text)) {
      continue;
    }
    const match = HOURS_PER_WEEK.exec(line.text);
    const hours = match ? hoursOf(match[1] ?? "", match[2]) : null;
    if (match && hours) {
      const key = `${hours.min}-${hours.max}`;
      found.set(key, {
        value: hours,
        quote: around(line.text, match.index, match.index + match[0].length),
      });
    }
  }
  // Two different figures ("37.5 hours per week" and "40 hours per week") state none.
  const [only] = found.values();
  return found.size === 1 && only ? only : null;
}

/** Each license: the words that name it. A pattern names a credential, not the work. */
const LICENSE_TERMS: readonly [License, RegExp][] = [
  [
    "rn",
    /\b(?:RN|R\.N\.)\b(?!\s*(?:to\s+patient|staff|ratio))|\bregistered\s+(?:professional\s+)?nurse\b/u,
  ],
  ["lpn", /\bLPN\b|\blicensed\s+practical\s+nurse\b/iu],
  ["np", /\bnurse\s+practitioner\b|\bN\.?P\.?\s+(?:licen\w*|certif\w*)/iu],
  ["cna", /\bCNA\b|\bcertified\s+nurs(?:e|ing)\s+(?:aide|assistant)\b/iu],
  ["hha", /\bHHA\b|\bhome\s+health\s+aide\b/iu],
  ["cdl", /\bCDL\b|\bcommercial\s+driver(?:'|’)?s?\s+licen[cs]e\b/iu],
  [
    "drivers_license",
    /\bdriver(?:'|’)?s?(?:'|’)?\s+licen[cs]e\b|\bdriving\s+licen[cs]e\b/iu,
  ],
  [
    "teaching_certification",
    /\bteach(?:ing|er)\s+certifica\w*|\bcertified\s+teacher\b|\b(?:NYS|New\s+York\s+State)\s+(?:teaching\s+)?certifica\w*\s+in\s+(?:\w+\s+){0,3}(?:education|teaching|childhood|adolescence|school)\b/iu,
  ],
  ["bls", /\bBLS\b|\bbasic\s+life\s+support\b/iu],
  ["acls", /\bACLS\b|\badvanced\s+cardi(?:ac|ovascular)\s+life\s+support\b/iu],
  ["pals", /\bPALS\b|\bpediatric\s+advanced\s+life\s+support\b/iu],
  ["cpr", /\bCPR\b/u],
  ["emt", /\bEMT\b|\bemergency\s+medical\s+technician\b/iu],
  ["paramedic", /\bparamedic\b/iu],
  [
    "pharmacist",
    /\bpharmacist\s+licen\w*|\blicensed\s+(?:as\s+a\s+)?pharmacist\b|\blicen\w*\s+(?:to\s+practice\s+)?(?:as\s+a\s+)?(?:registered\s+)?pharmacist\b/iu,
  ],
  [
    "pharmacy_technician",
    /\bpharmacy\s+technician\s+(?:registration|certifica\w*|licen\w*)|\bregistered\s+pharmacy\s+technician\b|\bCPhT\b|\bPTCB\b/iu,
  ],
  [
    "physician",
    /\bmedical\s+licen\w*|\blicen\w*\s+to\s+practice\s+medicine\b/iu,
  ],
  [
    "physician_assistant",
    /\bPA-C\b|\bphysician\s+assistant\s+(?:licen\w*|certif\w*)/iu,
  ],
  [
    "social_work",
    /\bLCSW(?:-R)?\b|\bLMSW\b|\blicensed\s+(?:clinical|master)\s+social\s+worker\b/iu,
  ],
  [
    "mental_health",
    /\bLMHC\b|\bLMFT\b|\bCASAC\b|\blicensed\s+mental\s+health\s+counselor\b/iu,
  ],
  [
    "physical_therapist",
    /\bphysical\s+therap\w*\s+licen\w*|\blicensed\s+physical\s+therapist\b/iu,
  ],
  [
    "occupational_therapist",
    /\bOTR(?:\/L)?\b|\bCOTA\b|\boccupational\s+therap\w*\s+licen\w*/iu,
  ],
  [
    "speech_language",
    /\bCCC-SLP\b|\bspeech[\s-]language\s+patholog\w*\s+licen\w*/iu,
  ],
  [
    "respiratory_therapist",
    /\bRRT\b|\bCRT\b|\brespiratory\s+therap\w*\s+licen\w*/iu,
  ],
  [
    "radiologic_technologist",
    /\bARRT\b|\bradiologic\s+technolog\w*\s+licen\w*/iu,
  ],
  [
    "cpa",
    /\bCPA\b(?!\s+(?:audited|reviewed|prepared|firms?))|\bcertified\s+public\s+accountant\b/u,
  ],
  [
    "professional_engineer",
    /\bprofessional\s+engineer(?:'|’)?s?\s+licen\w*|\bP\.E\.\s+licen\w*|\blicensed\s+professional\s+engineer\b/iu,
  ],
  ["security_guard", /\bsecurity\s+guard\s+(?:licen\w*|registration|card)\b/iu],
  [
    "forklift",
    /\bforklift\s+(?:certifica\w*|licen\w*)|\bcertified\s+forklift\b/iu,
  ],
  [
    "food_safety",
    /\bServSafe\s+(?:certifica\w*|certified|card|manager|food\s+handler)|\bfood\s+(?:handler|protection|safety\s+manager)(?:'|’)?s?\s+(?:certifica\w*|card|permit)/iu,
  ],
  [
    "attorney",
    /\badmi(?:tted|ssion)\s+to\s+(?:practice\s+(?:law\s+)?in|the\s+(?:\w+\s+){0,3}bar)|\bbar\s+admission\b|\bmember\s+(?:in\s+good\s+standing\s+)?of\s+the\s+(?:\w+\s+){0,3}bar\b/iu,
  ],
  [
    "insurance_license",
    /\b(?:life\s+(?:and|&)\s+health|property\s+(?:and|&)\s+casualty|insurance)\s+licen\w*/iu,
  ],
  ["finra", /\bSeries\s+(?:6|7|24|63|65|66)\b|\bSIE\b/u],
  [
    "medical_technologist",
    /\b(?:clinical\s+laboratory|medical|cyto)\s*technolog\w*\s+licen\w*|\bNYS\s+(?:CLT|CLS|MT)\b|\bcytotechnolog\w*\s+(?:licen\w*|certif\w*)/iu,
  ],
];

/** A line names a credential when it says license, certification, or the like. */
const CREDENTIAL_NOUN =
  /\blicen[cs]\w*|\bcertif\w*|\bregistration\b|\bregistered\s+(?:with|in)\b|\bcredential\w*|\bpermit\b|\bendorsement\b|\badmi(?:tted|ssion)\s+to\b|\bbar\s+admission\b|\bSeries\s+\d|\bCDL\b|\bBLS\b|\bACLS\b|\bPALS\b|\bCPR\b|\bLCSW|\bLMSW|\bCPA\b|\bLPN\b|\bCNA\b|\bHHA\b|\bARRT\b|\bRRT\b|\bOTR\b|\bPA-C\b|\bCASAC\b|\bLMHC\b/iu;
/** "For Health Department positions only" applies to other jobs on the same list. */
const ONLY_SOME_POSITIONS = /\bpositions\s+only\b/iu;
/** One of several credentials, any of which will do. */
const ALTERNATIVE_CREDENTIAL =
  /\bor\s+(?:a\s+)?(?:similar|other|equivalent|comparable|related)\b|\bone\s+of\s+the\s+following\b|\bcourse\b/iu;
/** Words that make a credential a requirement. */
const REQUIRED_CUE =
  /\b(?:required|requires?|must|mandatory|necessary|need(?:ed|s)?\s+to|valid|current(?:ly)?|active|possess(?:ion)?|maintain|hold|eligib\w*\s+for|condition\s+of\s+employment|obtain(?:ed)?\s+within|unrestricted|in\s+good\s+standing)\b/iu;
/** Words that make it something less. */
const PREFERRED_CUE =
  /\b(?:prefer\w*|desir\w*|a\s+plus|plus\b|nice\s+to\s+have|ideal\w*|bonus|helpful|advantage|encouraged|optional|ability\s+to\s+obtain|willing(?:ness)?\s+to\s+obtain|pursu\w*|working\s+towards?|eligible\s+to\s+sit)\b/iu;
/** The posting describes duties about other people's credentials. */
const CREDENTIAL_DUTY =
  /\b(?:compliance|experience\s+as\s+an?|verif\w*|track\w*|monitor\w*|ensur\w*\s+(?:that\s+)?(?:staff|employees|team)|staff(?:'|’)?s?\s+licen|supervis\w*|oversee\w*|train(?:s|ing)?\s+(?:staff|others)|instruct\w*|teach(?:es|ing)\s+(?:BLS|CPR|ACLS)|direct\w*\s+(?:RN|LPN|nursing))\b/iu;

/**
 * A line's clauses: "Bachelor's degree required; Master's preferred" is a
 * requirement and a preference, read apart.
 */
function clausesOf(text: string): string[] {
  return text
    .split(/;\s+|(?<=[a-z)])\.\s+(?=[A-Z])/u)
    .map((clause) => clause.trim())
    .filter(Boolean);
}

function readLicenses(lines: readonly Line[]): Found<License>[] {
  const found: Found<License>[] = [];
  for (const line of lines) {
    if (
      line.section === "preferred" ||
      line.section === "benefits" ||
      ONLY_SOME_POSITIONS.test(line.heading) ||
      ONLY_SOME_POSITIONS.test(line.text)
    ) {
      continue;
    }
    for (const clause of clausesOf(line.text)) {
      if (
        !CREDENTIAL_NOUN.test(clause) ||
        PREFERRED_CUE.test(clause) ||
        ALTERNATIVE_CREDENTIAL.test(clause) ||
        CREDENTIAL_DUTY.test(clause) ||
        (line.section !== "requirements" && !REQUIRED_CUE.test(clause))
      ) {
        continue;
      }
      for (const [license, pattern] of LICENSE_TERMS) {
        const match = pattern.exec(clause);
        if (
          !match ||
          (license === "cpr" && found.some((item) => item.value === "bls"))
        ) {
          continue;
        }
        addOnce(
          found,
          license,
          around(clause, match.index, match.index + match[0].length),
        );
      }
    }
  }
  return found;
}

const ENTRY_LEVEL_TITLE = /\bentry[\s-]level\b/iu;
const ENTRY_LEVEL_STATEMENTS = [
  /\bno\s+(?:prior\s+|previous\s+|work\s+|related\s+|professional\s+)*experience(?:\s+or\s+(?:diploma|degree|education))?\s+(?:is\s+)?(?:required|necessary|needed)\b/iu,
  /\bno\s+experience\s*\??\s*no\s+problem\b/iu,
  /\b(?:this\s+is\s+(?:an?\s+)?|is\s+an?\s+|an?\s+(?:hourly\s+|salaried\s+)?)entry[\s-]level\s+(?:position|role|job|opportunity|opening|manager|management|leader|career)s?\b/iu,
  /\b(?:this|the)\s+(?:position|role|job)\s+is\s+entry[\s-]level\b/iu,
];
const NOT_ENTRY_LEVEL =
  /\bnot\s+(?:an?\s+)?entry[\s-]level\b|\bbeyond\s+(?:an?\s+)?entry[\s-]level\b|\bentry[\s-]level\s+(?:staff|employees|team\s+members|associates|candidates\s+will\s+not)\b/iu;

function readEntryLevel(
  title: string,
  lines: readonly Line[],
): Found<true> | null {
  if (lines.some((line) => NOT_ENTRY_LEVEL.test(line.text))) {
    return null;
  }
  if (ENTRY_LEVEL_TITLE.test(title)) {
    return { value: true, quote: title.trim() };
  }
  for (const line of lines) {
    if (line.section === "preferred") {
      continue;
    }
    for (const pattern of ENTRY_LEVEL_STATEMENTS) {
      const match = pattern.exec(line.text);
      if (match) {
        return {
          value: true,
          quote: around(line.text, match.index, match.index + match[0].length),
        };
      }
    }
  }
  return null;
}

const DEGREE_TERMS: readonly [DegreeLevel, RegExp][] = [
  [
    "high_school",
    /\bhigh\s+school\s+(?:diploma|graduate|education|equivalen\w*)|\bGED\b|\bHSE\s+diploma\b|\bhigh\s+school\s+or\s+(?:GED|equivalen\w*)/iu,
  ],
  [
    "associate",
    /\bassociate(?:'|’)?s?(?:'|’)?\s+(?:degree|of\s+(?:applied\s+)?(?:science|arts))\b|\btwo[\s-]year\s+(?:college\s+)?degree\b|\bA\.A\.S\.?\b|\bAAS\s+degree\b/iu,
  ],
  [
    "bachelor",
    /\bbachelor(?:'|’)?s?(?:'|’)?(?:\s+degree|\s+of\s+(?:science|arts)|\s+in\b)|\bbaccalaureate\b|\bfour[\s-]year\s+(?:college\s+)?degree\b|\b(?:BS|BA|B\.S\.|B\.A\.)\s+(?:degree|in)\b|\bBS\/BA\b|\bBA\/BS\b/iu,
  ],
  [
    "master",
    /\bmaster(?:'|’)?s?(?:'|’)?(?:\s+degree|\s+of\s+(?:science|arts|business|social\s+work|public)|\s+in\b)|\bMBA\b|\bMSW\b|\bM\.S\.\s+(?:degree|in)\b/iu,
  ],
  [
    "doctorate",
    /\bdoctor(?:ate|al)\b|\bPh\.?D\.?\b|\bM\.D\.|\bMD\b|\bD\.O\.|\bPharm\.?\s?D\b|\bDPT\b|\bJ\.D\.|\bJD\b|\bDDS\b|\bDMD\b/u,
  ],
];
const DEGREE_REQUIRED_CUE =
  /\b(?:required|requires?|must\s+(?:have|possess|hold)|minimum(?:\s+of)?|at\s+(?:a\s+)?minimum|mandatory|is\s+necessary)\b/iu;
/** Experience or another path can stand in for the degree. */
const DEGREE_SUBSTITUTE =
  /\bequivalen\w*|\bin\s+lieu\b|\bcombination\s+of\b|\bor\s+(?:\d+\+?\s+years|(?:relevant|related|comparable|commensurate|significant|work|professional)\s+experience)|\bsubstitut\w*|\bexperience\s+(?:may|can|will)\s+(?:be\s+)?(?:substitut|consider|accept)|\btypically\b|\bor\s+similar\b|\bwill\s+be\s+considered\b/iu;
/** A student posting asks for progress toward a degree, not a degree. */
const DEGREE_IN_PROGRESS =
  /\b(?:toward|towards|pursuing|enrolled|enrollment|currently\s+(?:attending|enrolled|pursuing)|candidate\s+for|working\s+on|graduat\w*\s+(?:in|by|before)|expected\s+graduation|anticipated\s+graduation|rising|junior|senior\s+year|completed\s+at\s+least)\b/iu;

const DEGREE_RANK: Record<DegreeLevel, number> = {
  high_school: 0,
  associate: 1,
  bachelor: 2,
  master: 3,
  doctorate: 4,
};

/** "High school diploma or equivalent" is the GED, not experience standing in for a degree. */
const HIGH_SCHOOL_EQUIVALENCY =
  /\b(?:high\s+school(?:\s+(?:diploma|education|graduate))?|HS\s+diploma|GED)\s*(?:,|\/)?\s*(?:or\s+)?(?:its\s+|an?\s+|the\s+)?(?:GED|HSE|equivalen\w*)(?:\s+(?:diploma|certificate))?(?:\s*\(\s*GED\s*\))?/giu;

function substitutes(text: string): boolean {
  return DEGREE_SUBSTITUTE.test(
    text.replace(HIGH_SCHOOL_EQUIVALENCY, "high school diploma"),
  );
}

function readDegree(lines: readonly Line[]): Found<DegreeLevel> | null {
  let best: Found<DegreeLevel> | null = null;
  for (const [index, line] of lines.entries()) {
    if (line.section === "preferred" || line.section === "benefits") {
      continue;
    }
    const previous = lines[index - 1]?.text ?? "";
    const neighbors = [previous, line.text, line.next ?? ""].join(" ");
    // "High School Diploma or equivalent preferred Or" runs on into this line.
    const continues = /\bor$/iu.test(previous) ? previous : "";
    if (continues && PREFERRED_CUE.test(continues)) {
      continue;
    }
    for (const clause of clausesOf(line.text)) {
      const levels = DEGREE_TERMS.map(([level, pattern]) => ({
        level,
        match: pattern.exec(clause),
      })).filter(
        (entry): entry is { level: DegreeLevel; match: RegExpExecArray } =>
          entry.match !== null,
      );
      if (levels.length === 0 || PREFERRED_CUE.test(clause)) {
        continue;
      }
      if (substitutes(neighbors) || DEGREE_IN_PROGRESS.test(clause)) {
        // Experience that can replace a degree next to a degree requirement
        // means the posting requires no degree at all.
        return null;
      }
      if (
        line.section !== "requirements" &&
        !DEGREE_REQUIRED_CUE.test(clause)
      ) {
        continue;
      }
      // Paths in one clause ("Associate's and 2 years, or Bachelor's"): the least.
      const least = levels.reduce((lowest, level) =>
        DEGREE_RANK[level.level] < DEGREE_RANK[lowest.level] ? level : lowest,
      );
      // Separate requirements add up: the most any one asks.
      if (!best || DEGREE_RANK[least.level] > DEGREE_RANK[best.value]) {
        best = {
          value: least.level,
          quote: around(
            clause,
            least.match.index,
            least.match.index + least.match[0].length,
          ),
        };
      }
    }
  }
  return best;
}

const UNION_LABEL =
  /(?<!credit\s)\b(?:bargaining\s+unit|union(?:\s+(?:code|affiliation|status|name))?|represented\s+by)\s*:\s*([^\n;|]{1,60})/iu;
const NON_UNION_VALUE =
  /^(?:M\/?C\b|management|confidential|non[\s-]?union|non[\s-]?represented|not\s+represented|unrepresented|none\b|no\b)/iu;
const UNKNOWN_VALUE = /^(?:n\/?a|tbd|varies|other)\b/iu;
const UNION_NAMES =
  /\b(?:CSEA|UUP|PEF|NYSCOPBA|NYSNA|AFSCME|SEIU|1199|Teamsters|IBEW|UFCW|UAW|USW|CWA|IAM|NYSUT|PSC|GSEU|Council\s+82|Local\s+\d{2,4})\b/u;
const UNION_STATEMENTS = [
  /\b(?:this|the)\s+(?:position|role|job|title)\s+is\s+(?:a\s+)?(?:union|represented|covered\s+by\s+(?:a|the)\s+(?:\w+\s+){0,4}(?:collective\s+bargaining|union|labor)\s+(?:agreement|contract)|(?:in|part\s+of)\s+(?:the\s+)?(?:\w+\s+){0,4}bargaining\s+unit)\b/iu,
  /\b(?:a|this)\s+union(?:ized)?\s+(?:position|role|job)\b/iu,
  /\bcovered\s+by\s+(?:a|the)\s+(?:\w+\s+){0,4}collective\s+bargaining\s+agreement\b/iu,
  /\b(?:this|the)\s+(?:position|role|job|title)\s+is\s+(?:\w+\s+){0,3}represented\s+by\b/iu,
];
const NON_UNION_STATEMENT =
  /\b(?:this|the)\s+(?:position|role|job)\s+is\s+(?:a\s+)?non[\s-]?(?:union|represented)\b|\bnon[\s-]union\s+(?:position|role|job)\b/iu;

function readUnion(lines: readonly Line[]): Found<boolean> | null {
  const found = new Map<boolean, string>();
  for (const line of lines) {
    const label = UNION_LABEL.exec(line.text);
    if (label) {
      const value = (label[1] ?? "").trim();
      if (NON_UNION_VALUE.test(value)) {
        found.set(false, label[0].trim());
      } else if (value && !UNKNOWN_VALUE.test(value)) {
        found.set(true, label[0].trim());
      }
      continue;
    }
    const negative = NON_UNION_STATEMENT.exec(line.text);
    if (negative) {
      found.set(
        false,
        around(line.text, negative.index, negative.index + negative[0].length),
      );
      continue;
    }
    for (const pattern of UNION_STATEMENTS) {
      const match = pattern.exec(line.text);
      if (match) {
        found.set(
          true,
          around(line.text, match.index, match.index + match[0].length),
        );
      }
    }
    const name = UNION_NAMES.exec(line.text);
    if (
      name &&
      /\b(?:represented|bargaining\s+unit|union\s+(?:position|membership|member)|member\s+of\s+the)\b/iu.test(
        line.text,
      ) &&
      !/\bbenefits?\b/iu.test(line.text)
    ) {
      found.set(
        true,
        around(line.text, name.index, name.index + name[0].length),
      );
    }
  }
  const [only] = found;
  return found.size === 1 && only ? { value: only[0], quote: only[1] } : null;
}

const BENEFIT_TERMS: readonly [Benefit, RegExp][] = [
  [
    "health",
    /\bhealth\s+(?:and|&)\s+(?:retirement|welfare|wellness)\s+(?:plans?|benefits?|options)\b|\b(?:medical|health(?:\s?care)?)\s+(?!insurance\s+portability)(?:insurance|coverage|benefits?|plans?|care\s+(?:insurance|coverage))\b|\bmedical(?=\s*(?:,|\/|&|and)\s*(?:prescription\s*(?:,|and)\s*)?(?:dental|vision|rx))|\bhealth(?=\s*(?:,|\/|&|and)\s*(?:dental|vision))/iu,
  ],
  [
    "dental",
    /\bdental\b(?!\s+(?:undergraduate|teaching|education|faculty|research|assistant|hygien\w*|clinic|school|medicine|office|practice|care\s+to|units?|students?|patients?|services?\s+to))/iu,
  ],
  [
    "vision",
    /\bvision\s+(?:insurance|coverage|care|benefits?|plans?)\b|(?:dental|medical|health)\s*(?:,|\/|&|and)\s*(?:\w+\s*(?:,|&|and)\s*)?vision\b/iu,
  ],
  [
    "retirement",
    /\b401\s?\(?k\)?|\b403\s?\(?b\)?|\b457\s?\(?b\)?|\bpension\b|\bretirement\s+(?:plans?|savings|benefits?|programs?|contributions?|options|system|account)|\b(?:NYSLRS|TIAA|ERS|TRS)\b/iu,
  ],
  [
    "pto",
    /\bpaid\s+time\s+off\b|\bPTO\b|\bpaid\s+(?:holidays?|vacation|sick|leave|personal)\b|\bvacation\s+(?:time|days|leave|and)\b|\bsick\s+(?:time|leave|days)\b|\bholiday\s+pay\b|\bpaid\s+(?:and\s+)?(?:floating\s+)?holidays\b/iu,
  ],
  [
    "tuition",
    /\btuition(?:\s+and\/or(?:\s+\w+){1,3}?)?\s+(?:assistance|reimbursement|remission|waiver|benefits?|discount|support)\b|\beducation(?:al)?\s+assistance\b/iu,
  ],
  [
    "life_insurance",
    /\blife\s+insurance\b|\blife\s+(?:and|&)\s+(?:AD&D|accidental|disability)\b|\bgroup\s+life\b/iu,
  ],
  [
    "disability",
    /\bdisability\s+(?:insurance|coverage|benefits?|plans?)\b|\b(?:short|long)[\s-]term\s+disability\b|(?:life|AD&D)\s+(?:and|&)\s+disability\b/iu,
  ],
  [
    "parental_leave",
    /\bparental\s+leave\b|\bmaternity\b|\bpaternity\b|\bpaid\s+family\s+leave\b|\bfamily\s+leave\b|\bbonding\s+leave\b|\badoption\s+(?:assistance|benefits?)\b/iu,
  ],
];
/** A line that offers something. */
const OFFER_CUE =
  /\b(?:benefits?|offer\w*|eligib\w*|includ\w*|provid\w*|enjoy|perks|package|we\s+(?:also\s+)?(?:have|give)|you(?:'|’)ll\s+(?:get|receive|have)|competitive|comprehensive|generous|employer[\s-]paid|company[\s-]paid|matching|match)\b/iu;
/** Duties that handle other people's benefits or plans. */
const BENEFIT_DUTY =
  /\b(?:verif\w*|bill\w*|claims?|process\w*|administ\w*|enroll\w*\s+(?:members|employees|clients|patients)|members?(?:'|’)|customers?(?:'|’)|clients?(?:'|’)|patients?(?:'|’)?|sell\w*|market\w*|products?|underwrit\w*|plan\s+design|compliance|audit\w*|reconcil\w*|payroll|analy\w*)\b/iu;
/** "No Benefits" or benefits for another group of employees. */
const NO_BENEFITS =
  /\(no\s+benefits\)|\bwith\s+no\s+benefits\b|^no\s+benefits\b|\b(?:this|the)\s+(?:position|role|job)\s+is\s+not\s+(?:be\s+)?eligible\s+for\s+(?:any\s+)?benefits\b/iu;

function readBenefits(lines: readonly Line[]): Found<Benefit>[] {
  if (lines.some((line) => NO_BENEFITS.test(line.text))) {
    return [];
  }
  const termsIn = (text: string) =>
    BENEFIT_TERMS.flatMap(([benefit, pattern]) => {
      const match = pattern.exec(text);
      return match ? [{ benefit, match }] : [];
    });
  const hits = lines.map((line) =>
    BENEFIT_DUTY.test(line.text) ? [] : termsIn(line.text),
  );
  const found: Found<Benefit>[] = [];
  for (const [index, line] of lines.entries()) {
    const own = hits[index] ?? [];
    if (own.length === 0) {
      continue;
    }
    // Offered: under a benefits heading, worded as an offer, a list of
    // benefits on one line, or a bullet in a run of benefit bullets.
    const listed =
      own.length >= 2 ||
      (line.text.length <= 80 &&
        ((hits[index - 1]?.length ?? 0) > 0 ||
          (hits[index + 1]?.length ?? 0) > 0));
    if (line.section !== "benefits" && !OFFER_CUE.test(line.text) && !listed) {
      continue;
    }
    const terms = [...own];
    // In a list that names dental or vision, "life" and "disability" are coverage too.
    if (
      own.some(({ benefit }) => benefit === "dental" || benefit === "vision")
    ) {
      for (const [benefit, pattern] of LISTED_TERMS) {
        const match = pattern.exec(line.text);
        if (match) {
          terms.push({ benefit, match });
        }
      }
    }
    for (const { benefit, match } of terms) {
      addOnce(
        found,
        benefit,
        around(line.text, match.index, match.index + match[0].length),
      );
    }
  }
  return found;
}

const LISTED_TERMS: readonly [Benefit, RegExp][] = [
  [
    "health",
    /\b(?:medical|health)\b(?!\s+(?:insurance\s+portability|records?|information|history|and\s+safety))/iu,
  ],
  ["vision", /\b(?:optical|eye\s+care)\b/iu],
  ["life_insurance", /\blife\b(?!\s+(?:support|cycle|style|balance))/iu],
  ["disability", /\bdisability\b/iu],
];

const MONEY = String.raw`\$\s?(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s*(k|K)?`;
const BONUS_NAME = String.raw`(?:sign[\s-]?on|signing|hiring|new[\s-]hire|sign[\s-]up)\s+bonus`;
const BONUS_PATTERNS = [
  // "$5,000 sign-on bonus", "up to $10,000 Sign-On Bonus", "$2,000 Summer
  // Internship Sign-on Bonus", "$2,500-$5,000 sign on bonus".
  new RegExp(
    String.raw`(up\s+to\s+)?${MONEY}(?:\s*(?:-|–|to)\s*${MONEY})?(?:\s+[A-Za-z][\w-]*){0,3}?\s+${BONUS_NAME}`,
    "iu",
  ),
  // "sign-on bonus of $3,000", "Sign On Bonus: up to $7,500".
  new RegExp(
    String.raw`${BONUS_NAME}\s*(?:of|:|-|–|up\s+to|worth)?\s*(up\s+to\s+)?${MONEY}`,
    "iu",
  ),
];

function dollars(amount: string | undefined, thousands: string | undefined) {
  const value = Number((amount ?? "").replace(/,/gu, ""));
  return thousands ? value * 1000 : value;
}

function readSignOnBonus(
  lines: readonly Line[],
): Found<{ amount: number; currency: "USD"; upTo: boolean }> | null {
  for (const line of lines) {
    if (/\breferral\b|\bretention\b/iu.test(line.text)) {
      continue;
    }
    const [before, after] = BONUS_PATTERNS.map((pattern) =>
      pattern.exec(line.text),
    );
    let amount: number | null = null;
    let upTo = false;
    let match: RegExpExecArray | null = null;
    if (before) {
      match = before;
      const low = dollars(before[2], before[3]);
      const high = before[4] ? dollars(before[4], before[5]) : null;
      amount = high ?? low;
      upTo = Boolean(before[1]) || high !== null;
    } else if (after) {
      match = after;
      amount = dollars(after[2], after[3]);
      upTo = Boolean(after[1]);
    }
    if (match && amount !== null && amount >= 100 && amount <= 100_000) {
      return {
        value: { amount, currency: "USD", upTo },
        quote: around(line.text, match.index, match.index + match[0].length),
      };
    }
  }
  return null;
}

export interface PostingText {
  title: string | null | undefined;
  /** The published description Markdown (`descriptionMarkdown`). */
  markdown: string | null | undefined;
}

function isStatedType(value: string): value is StatedEmploymentType {
  return (STATED_EMPLOYMENT_TYPES as readonly string[]).includes(value);
}

/**
 * Every statement the posting makes, ungated and unchecked against the
 * posting's own words. `readStatements` is the checked, gated read.
 */
export function allStatements(posting: PostingText): StatementFacts {
  const title = plainText(posting.title ?? "").trim();
  const markdown = posting.markdown ?? "";
  if (!markdown.trim()) {
    return NO_STATEMENTS;
  }
  const lines = postingLines(markdown);
  const type = statedEmploymentType(title, markdown);
  const hours = readHours(lines);
  const entry = readEntryLevel(title, lines);
  const degree = readDegree(lines);
  const union = readUnion(lines);
  const bonus = readSignOnBonus(lines);
  return {
    employmentType:
      type && isStatedType(type.value)
        ? described({ value: type.value, quote: type.quote })
        : null,
    shifts: readShifts(title, lines).map(described),
    hoursPerWeek: hours ? described(hours) : null,
    licenses: readLicenses(lines).map(described),
    entryLevel: entry ? described(entry) : null,
    requiredDegree: degree ? described(degree) : null,
    union: union ? described(union) : null,
    benefits: readBenefits(lines).map(described),
    signOnBonus: bonus ? described(bonus) : null,
  };
}

/** Drops every statement whose quote is not in the posting's title or text. */
export function checkedStatements(
  statements: StatementFacts,
  posting: PostingText,
): StatementFacts {
  const inPosting = <T extends { quote: string | null }>(fact: T | null) =>
    fact?.quote && quotedIn(fact.quote, posting.markdown, posting.title)
      ? fact
      : null;
  const each = <T extends { quote: string | null }>(facts: readonly T[]) =>
    facts.filter((fact) => inPosting(fact) !== null);
  return {
    employmentType: inPosting(statements.employmentType),
    shifts: each(statements.shifts),
    hoursPerWeek: inPosting(statements.hoursPerWeek),
    licenses: each(statements.licenses),
    entryLevel: inPosting(statements.entryLevel),
    requiredDegree: inPosting(statements.requiredDegree),
    union: inPosting(statements.union),
    benefits: each(statements.benefits),
    signOnBonus: inPosting(statements.signOnBonus),
  };
}

/** Empties every field `PUBLISHED_STATEMENTS` gates off. */
export function gatedStatements(
  statements: StatementFacts,
  published: Record<StatementField, boolean> = PUBLISHED_STATEMENTS,
): StatementFacts {
  const gated = { ...statements } as Record<StatementField, unknown>;
  for (const field of STATEMENT_FIELDS) {
    if (!published[field]) {
      gated[field] = NO_STATEMENTS[field];
    }
  }
  return gated as StatementFacts;
}

/** The statements a job publishes: read, quote-checked, and gated. */
export function readStatements(posting: PostingText): StatementFacts {
  return gatedStatements(checkedStatements(allStatements(posting), posting));
}

/**
 * The posting's own work-mode statement, kept only when its words are in
 * the posting (`statedWorkMode` quotes the plain text it reads).
 */
export function checkedWorkMode(posting: PostingText) {
  const stated = statedWorkMode(posting.title, posting.markdown);
  return stated && quotedIn(stated.quote, posting.markdown, posting.title)
    ? stated
    : null;
}
