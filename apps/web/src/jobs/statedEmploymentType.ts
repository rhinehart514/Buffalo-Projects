import type { EmploymentType } from "./schema";

/**
 * The employment type a posting states in its own words, with the words. It
 * reads only explicit statements: a labeled field ("Job Type: Full-Time"), a
 * title that names the schedule ("Full-time Night Operations Mgr"), or a
 * sentence about this role ("This is a part-time position", "accepting
 * applications for current and future part-time openings").
 *
 * It never guesses. Benefits boilerplate ("for full and part-time
 * employees"), career-path asides ("all full-time positions are posted
 * internally first") and ranges ("part-time to full-time") are not
 * statements about the role, and a posting that states two different types
 * states none.
 */
export interface StatedEmploymentType {
  value: EmploymentType;
  /** The words that state it, as the posting has them. */
  quote: string;
}

const SCHEDULE = String.raw`(full|part)[\s-]?time`;
const ROLE_NOUN = String.raw`(?:position|role|job|opportunity|opening|appointment|assignment)s?`;

/**
 * Field labels whose value is the employment type. The value must begin with
 * a type word: "Position Type: Faculty" or "Job Type: Varies" states nothing,
 * "International Sales" is not an internship, and "FLSA Status: Exempt" or
 * "Appointment: Probationary" is not a type. A school district's
 * "Appointment: Temporary - July 1, 2026 - June 30, 2027" and Catholic
 * Health's "Status: Per Diem" are.
 */
const LABELED = new RegExp(
  String.raw`\b(?:(?:job|employment|employee|position|work|appointment|time)\s+type|(?:employment|position|job)\s+status|appointment|status)\s*[:\-–]\s*(${SCHEDULE}|temporary|seasonal|contract(?:or)?|internship|per[\s-]diem|fellowship)\b[^\n.;|]{0,40}`,
  "giu",
);

/** A labeled value other than full- or part-time, as an employment type. */
function labelValue(word: string): EmploymentType | null {
  switch (word) {
    case "temporary":
    case "seasonal":
    case "internship":
    case "fellowship":
      return word;
    case "contract":
    case "contractor":
      return "contract";
    case "per diem":
    case "per-diem":
      return "per_diem";
    default:
      return null;
  }
}

/** Sentences about this role. Each match's first group is "full" or "part". */
const STATEMENTS = [
  // "This full-time position will be based", "This is considered a
  // part-time position", "In this full-time role".
  new RegExp(
    String.raw`\b(?:this|the)\s+(?:(?:is|will\s+be|is\s+considered)\s+(?:a|an)\s+)?${SCHEDULE}\s+(?:[a-z/-]+\s+){0,2}?${ROLE_NOUN}\b`,
    "giu",
  ),
  // "seeks a full-time Broadcast Engineer", "accepting applications for
  // current and future part-time openings", "is looking for a part-time
  // experienced mathematics teacher".
  new RegExp(
    String.raw`\b(?:seek(?:s|ing)?|recruit(?:s|ing)?(?:\s+for)?|looking\s+for|searching\s+for|hiring(?:\s+for)?|(?<!only\s+(?:able\s+)?)to\s+hire|to\s+fill|applications\s+for)\s+(?:(?:a|an|one|multiple|several|current\s+and\s+future)\s+)?(?:(?:highly\s+)?qualified\s+|experienced\s+)?${SCHEDULE}\b(?![\s,]*(?:and|or|to|\/|temporary|seasonal|per[\s-]diem)\b)`,
    "giu",
  ),
  // "for a full-time academic position".
  new RegExp(
    String.raw`\bfor\s+(?:a|an)\s+${SCHEDULE}\s+(?:[a-z/-]+\s+){0,3}?${ROLE_NOUN}\b`,
    "giu",
  ),
];

/** Sentences naming another type: "This is a per diem position", "this temporary role". */
const OTHER_STATEMENT = new RegExp(
  String.raw`\b(?:this|the)\s+(?:(?:is|will\s+be|is\s+considered)\s+(?:a|an)\s+)?(temporary|seasonal|per[\s-]diem)\s+(?:[a-z/-]+\s+){0,2}?${ROLE_NOUN}\b`,
  "giu",
);

/** "is hiring seasonal Barbacks". */
const HIRING_OTHER =
  /\bhiring\s+(temporary|seasonal)\s+(?!(?:and|or|to)\b)[a-z]/giu;

/**
 * A line that is the schedule: "Full Time - 10-month work year", or a
 * heading that ends in it: "ANTICIPATED REGISTERED PROFESSIONAL NURSE
 * (School) -FULL TIME".
 */
const SCHEDULE_LINES = [
  new RegExp(
    String.raw`^[\s>•-]*${SCHEDULE}(?:\s*[-–—(][^\n]{0,60})?\s*$`,
    "gimu",
  ),
  new RegExp(String.raw`^[^\n]{3,80}?\s[-–—]\s*${SCHEDULE}\s*$`, "gimu"),
];

/** A title naming its schedule: "Full Time Asst Grocery Mgr", "Pharmacist- Part Time", "Tech - FT - Nights". */
const TITLE_SCHEDULE = new RegExp(
  String.raw`(?:^|[\s(\[\-–—/,|])${SCHEDULE}(?=$|[\s)\]\-–—/,|:])`,
  "giu",
);
const TITLE_ABBREVIATION = /(?:^|\s[-–(]\s?)(FT|PT)(?=\s?[-–)]|$)/gu;
const TITLE_OTHER_TYPE =
  /\b(?:per[\s-]?diem|temporary|seasonal|intern(?:ship)?|contract)\b/iu;

/** Posting HTML or Markdown as plain lines, for the statement readers. */
export function plainText(value: string): string {
  return value
    .replace(/<\/(?:p|div|li|h\d|tr|br)>|<br\s*\/?>/giu, "\n")
    .replace(/<[^>]+>/gu, " ")
    .replace(/&nbsp;|&#160;|\u00a0/giu, " ")
    .replace(/&amp;/giu, "&")
    .replace(/[*_]+/gu, "")
    .replace(/[ \t]+/gu, " ");
}

function schedule(word: string | undefined): EmploymentType | null {
  const lower = word?.toLowerCase();
  return lower === "full" || lower === "f"
    ? "full_time"
    : lower === "part" || lower === "p"
      ? "part_time"
      : null;
}

function labeledType(text: string): StatedEmploymentType | null {
  const found = new Map<EmploymentType, string>();
  for (const match of text.matchAll(LABELED)) {
    const word = (match[1] ?? "").toLowerCase().replace(/[\s-]+/gu, " ");
    const value = schedule(match[2]) ?? labelValue(word);
    if (value && !found.has(value)) {
      found.set(value, match[0].trim());
    }
  }
  const [only] = found;
  return found.size === 1 && only ? { value: only[0], quote: only[1] } : null;
}

function titleType(title: string): StatedEmploymentType | null {
  const found = new Set<EmploymentType>();
  for (const match of title.matchAll(TITLE_SCHEDULE)) {
    const value = schedule(match[1]);
    if (value) {
      found.add(value);
    }
  }
  for (const match of title.matchAll(TITLE_ABBREVIATION)) {
    const value = schedule(match[1]?.[0]);
    if (value) {
      found.add(value);
    }
  }
  const other = TITLE_OTHER_TYPE.exec(title)?.[0];
  if (other) {
    // "Pharmacy Intern", "Temporary Office Assistant 1 Pool": the title's
    // own type, unless it also names a schedule ("FT ... Temporary").
    const value = titleOtherType(other);
    return found.size === 0 && value ? { value, quote: title.trim() } : null;
  }
  const [only] = found;
  return found.size === 1 && only ? { value: only, quote: title.trim() } : null;
}

function titleOtherType(word: string): EmploymentType | null {
  const lower = word.toLowerCase().replace(/[\s-]+/gu, "");
  if (lower === "intern" || lower === "internship") {
    return "internship";
  }
  if (lower === "perdiem") {
    return "per_diem";
  }
  // "Contract" in a title is often the work ("Contract Manager"), not the type.
  return lower === "temporary" || lower === "seasonal" ? lower : null;
}

function sentenceTypes(text: string): Map<EmploymentType, string> {
  const found = new Map<EmploymentType, string>();
  for (const pattern of [
    ...STATEMENTS,
    OTHER_STATEMENT,
    HIRING_OTHER,
    ...SCHEDULE_LINES,
  ]) {
    for (const match of text.matchAll(pattern)) {
      const word = (match[1] ?? "").toLowerCase().replace(/[\s-]+/gu, " ");
      const value = schedule(match[2] ?? match[1]) ?? labelValue(word);
      if (value && !found.has(value)) {
        found.set(value, match[0].replace(/\s+/gu, " ").trim());
      }
    }
  }
  return found;
}

/**
 * The type the posting states, or null when it states none or contradicts
 * itself. A labeled field outranks the title and prose.
 */
export function statedEmploymentType(
  title: string | null | undefined,
  description: string | null | undefined,
): StatedEmploymentType | null {
  const text = plainText(description ?? "");
  const labeled = labeledType(text);
  if (labeled) {
    return labeled;
  }
  const fromTitle = title ? titleType(plainText(title)) : null;
  const fromText = sentenceTypes(text);
  if (fromTitle) {
    fromText.delete(fromTitle.value);
    return fromText.size === 0 ? fromTitle : null;
  }
  const [only] = fromText;
  return fromText.size === 1 && only
    ? { value: only[0], quote: only[1] }
    : null;
}
