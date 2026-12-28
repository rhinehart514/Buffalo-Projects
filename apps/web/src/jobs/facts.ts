import { isTechOpening, socCode } from "./occupations";
import { employerPayRange, sourceFieldPay } from "./payFactAdmission";
import { ANNUAL_FACTOR } from "./payUnits";
import {
  checkedWorkMode,
  NO_STATEMENTS,
  readStatements,
  STATEMENT_FIELDS,
  type License,
  type Shift,
  type StatementFacts,
} from "./postingStatements";
import {
  UNSTATED,
  type DEGREE_REQUIREMENTS,
  type FACT_WORK_MODES,
  type JobClassifications,
  type JobFacts,
  type JobPosting,
  type PublishedJob,
  type SENIORITY_LEVELS,
  type WorkMode,
} from "./schema";

/**
 * Facts read from the description text; hiring-system fields are layered on
 * top. Work mode and the posting statements are read by code, not Jev
 * (`statedWorkMode.ts`, `postingStatements.ts`), so a Jev pass leaves them out.
 */
export type DescriptionFacts = Pick<
  JobFacts,
  "pay" | "experience" | "deadline" | "skills"
> &
  Partial<Pick<JobFacts, "workMode"> & StatementFacts>;

const NO_CLASSIFICATIONS: JobClassifications = {
  degree: null,
  workMode: null,
  seniority: null,
  builderFit: null,
  occupation: null,
};

/** A hiring-system deadline as a calendar date, when it is one. */
function sourceFieldDeadline(deadline: string | null): JobFacts["deadline"] {
  const date = /^\d{4}-\d{2}-\d{2}/.exec(deadline ?? "")?.[0];
  return date ? { value: date, quote: deadline, origin: "source-field" } : null;
}

/**
 * The work mode the hiring system states, else the one the posting states in
 * its own words, with those words. Never inferred from an address.
 */
function postingWorkMode(
  posting: JobPosting,
  markdown: string | null,
): JobFacts["workMode"] {
  if (posting.workMode !== "unknown") {
    return { value: posting.workMode, quote: null, origin: "source-field" };
  }
  const stated = checkedWorkMode({ title: posting.title, markdown });
  return stated ? { ...stated, origin: "description" } : null;
}

/**
 * Turns a posting's description into the Markdown its statements are read
 * from. The refresh passes `descriptionMarkdown` (jsdom, ingest only); read
 * paths keep this module free of jsdom, which cannot load in the Vercel
 * server runtime, and read only descriptions that are already plain text.
 */
type DescriptionReader = (description: string) => string | null;

/** Plain-text descriptions as written; HTML waits for the refresh to convert. */
function plainDescription(description: string): string | null {
  return /<[a-z][^>]*>|&lt;[a-z]/i.test(description)
    ? null
    : description.trim();
}

/**
 * Facts the hiring system states in its own fields. These never need a model:
 * a Workday or Consider pay range is structured data, not prose. Work mode
 * and the posting statements also come from the posting's own explicit
 * words, read by code from the Markdown the description is published as, so
 * every quote is in the published text.
 */
export function sourceFieldFacts(
  posting: JobPosting,
  toMarkdown: DescriptionReader = plainDescription,
): JobFacts {
  const markdown = posting.description ? toMarkdown(posting.description) : null;
  return {
    descriptionHash: null,
    pay: sourceFieldPay(posting.compensation),
    experience: null,
    workMode: postingWorkMode(posting, markdown),
    deadline: sourceFieldDeadline(posting.deadline),
    skills: [],
    ...(markdown
      ? readStatements({ title: posting.title, markdown })
      : NO_STATEMENTS),
  };
}

function statementsOf(facts: Partial<StatementFacts>): StatementFacts {
  return Object.fromEntries(
    STATEMENT_FIELDS.map((field) => [
      field,
      facts[field] ?? NO_STATEMENTS[field],
    ]),
  ) as StatementFacts;
}

/** The part of stored facts that came from the description. */
export function descriptionFactsOf(facts: JobFacts): DescriptionFacts {
  const fromDescription = <T extends { origin: string } | null>(field: T) =>
    field?.origin === "description" ? field : null;
  return {
    pay: fromDescription(facts.pay),
    experience: facts.experience,
    workMode: fromDescription(facts.workMode),
    deadline: fromDescription(facts.deadline),
    skills: facts.skills,
    ...statementsOf(facts),
  };
}

/** Hiring-system fields win; the description only fills gaps. */
export function combineFacts(
  posting: JobPosting,
  description: DescriptionFacts,
  descriptionHash: string | null,
  toMarkdown: DescriptionReader = plainDescription,
): JobFacts {
  const fields = sourceFieldFacts(posting, toMarkdown);
  return {
    descriptionHash,
    pay: fields.pay ?? description.pay,
    experience: description.experience,
    // Code reads this run's text when there is one; a job kept without its
    // text keeps the statements it was published with.
    workMode:
      fields.workMode ??
      (posting.description ? null : (description.workMode ?? null)),
    deadline: fields.deadline ?? description.deadline,
    skills: description.skills,
    ...(posting.description ? statementsOf(fields) : statementsOf(description)),
  };
}

export function publishedJob(
  posting: JobPosting,
  checkedAt: string,
  evidenceBasis: PublishedJob["evidenceBasis"],
  toMarkdown: DescriptionReader = plainDescription,
): PublishedJob {
  return {
    ...posting,
    checkedAt,
    evidenceBasis,
    facts: sourceFieldFacts(posting, toMarkdown),
    classified: NO_CLASSIFICATIONS,
  };
}

/**
 * Where a value came from: "posting" is a hiring-system field; "classified"
 * is a Jev decision that passed its confidence gate.
 */
type ValueBasis = "posting" | "classified";

export interface AttributedValue<T extends string> {
  value: T;
  basis: ValueBasis;
  /** Jev's confidence for a classified value; null for a posting fact. */
  confidence: number | null;
}

function fromPosting<T extends string>(value: T): AttributedValue<T> {
  return { value, basis: "posting", confidence: null };
}

function fromClassification<T extends string>(
  decision: { value: T | typeof UNSTATED; confidence: number } | null,
): AttributedValue<T> | null {
  return decision === null || decision.value === UNSTATED
    ? null
    : {
        value: decision.value,
        basis: "classified",
        confidence: decision.confidence,
      };
}

export type StatedWorkMode = (typeof FACT_WORK_MODES)[number];
export type DegreeNeed = (typeof DEGREE_REQUIREMENTS)[number];
export type SeniorityLevel = (typeof SENIORITY_LEVELS)[number];

/** A posting fact first, then an accepted classification. */
export function jobWorkMode(
  job: PublishedJob,
): AttributedValue<StatedWorkMode> | null {
  const fact = job.facts.workMode?.value;
  return fact ? fromPosting(fact) : fromClassification(job.classified.workMode);
}

/**
 * Jev's degree decision. "not_required" also covers postings that ask for no
 * more than a high school diploma, which is how the no-degree filter reads them.
 */
export function jobDegree(
  job: PublishedJob,
): AttributedValue<DegreeNeed> | null {
  return fromClassification(job.classified.degree);
}

export function jobSeniority(
  job: PublishedJob,
): AttributedValue<SeniorityLevel> | null {
  return fromClassification(job.classified.seniority);
}

/** The last day to apply, from the hiring system or the posting text. */
export function jobDeadline(job: PublishedJob): string | null {
  return job.facts.deadline?.value ?? null;
}

/** Accepted builder fit from 0 to 1, or null when unknown. */
export function builderFit(job: PublishedJob): number | null {
  return job.classified.builderFit?.value ?? null;
}

export function factWorkMode(job: PublishedJob): WorkMode {
  return jobWorkMode(job)?.value ?? job.workMode;
}

/** The employer's lowest posted pay converted to a year (2080 hours), or null. */
export function annualMinimumPay(job: PublishedJob): number | null {
  const pay = employerPayRange(job);
  return pay?.min == null ? null : pay.min * ANNUAL_FACTOR[pay.period];
}

/**
 * True when Jev classified the posting, past its gate, as saying a degree is
 * not needed, only preferred, or replaceable by experience, or as asking for
 * no more than a high school diploma. Silent postings do not match.
 */
export function noDegreeRequired(job: PublishedJob): boolean {
  const degree = jobDegree(job);
  return degree !== null && degree.value !== "required";
}

export function skillTags(job: PublishedJob): string[] {
  return job.facts.skills.map((skill) => skill.value);
}

interface JobOccupation {
  /** O*NET-SOC 2019 code, e.g. "15-1252.00". */
  code: string;
  /** The 2018 SOC detailed occupation, e.g. "15-1252"; joins BLS OEWS. */
  socCode: string;
  title: string;
  /** Jev's confidence in its pick among the proposed occupations. */
  confidence: number;
}

/**
 * The posting's O*NET-SOC occupation when Jev picked one past its gate.
 * Showing it publicly needs `ONET_ATTRIBUTION` next to it.
 */
export function jobOccupation(job: PublishedJob): JobOccupation | null {
  const decision = job.classified.occupation;
  const value = decision?.value;
  return decision && value
    ? {
        code: value.code,
        socCode: socCode(value.code),
        title: value.title,
        confidence: decision.confidence,
      }
    : null;
}

/**
 * A computer occupation (SOC 15-1200) or one of the tech-enabled occupations
 * in `TECH_ENABLED_SOC_CODES`. Uncoded postings are not tech jobs.
 */
export function isTechJob(job: PublishedJob): boolean {
  const occupation = jobOccupation(job);
  return occupation !== null && isTechOpening(occupation.code, job.title);
}

export interface JobFactFilters {
  workMode: WorkMode | null;
  /** Minimum disclosed pay, in `payPeriod` when given. */
  minPay: number | null;
  payPeriod: string | null;
  payDisclosed: boolean;
  noDegreeRequired: boolean;
  seniority: SeniorityLevel | null;
  /** A skill tag, matched case-insensitively. */
  skill: string | null;
  /** An O*NET-SOC or SOC code or prefix: "15-1252", "15-12", or "29". */
  occupation: string | null;
  techOnly: boolean;
  /** A license or certification the posting requires, such as "rn" or "cdl". */
  license?: string | null;
  /** A shift the posting says the job works. */
  shift?: Shift | null;
  /** Shifts they can't work. */
  withoutShifts?: readonly Shift[];
  /** Only postings that say they are entry level or need no experience. */
  entryLevel?: boolean;
}

export function jobLicenses(job: PublishedJob): License[] {
  return job.facts.licenses.map((license) => license.value);
}

/** Hours in a posting's own title: "Nurse - Night Shift", "Overnight Stocker". */
function shiftsTitled(title: string): Shift[] {
  const text = title.toLowerCase();
  return (
    [
      ["night", /\b(night ?shift|nights|overnights?|3rd shift|third shift)\b/],
      ["evening", /\b(evenings?|2nd shift|second shift)\b/],
      ["weekend", /\b(weekends?|weekender)\b/],
      ["day", /\b(day ?shift|days|1st shift|first shift)\b/],
    ] as const
  ).flatMap(([shift, re]) => (re.test(text) ? [shift] : []));
}

/** The shifts its posting or its title says it works. */
export function jobShifts(job: PublishedJob): Shift[] {
  return [
    ...new Set([
      ...job.facts.shifts.map((shift) => shift.value),
      ...shiftsTitled(job.title ?? ""),
    ]),
  ];
}

/**
 * The filters shared by the jobs API, search service, and MCP. Each reads a
 * posting fact first and an accepted Jev classification second.
 */
export function matchesFactFilters(
  job: PublishedJob,
  filters: JobFactFilters,
): boolean {
  const pay = employerPayRange(job);
  if (filters.workMode !== null && factWorkMode(job) !== filters.workMode) {
    return false;
  }
  if (filters.payDisclosed && pay === null) {
    return false;
  }
  if (filters.payPeriod !== null && pay?.period !== filters.payPeriod) {
    return false;
  }
  if (
    filters.minPay !== null &&
    (pay?.min == null || pay.min < filters.minPay)
  ) {
    return false;
  }
  if (filters.noDegreeRequired && !noDegreeRequired(job)) {
    return false;
  }
  if (
    filters.seniority !== null &&
    jobSeniority(job)?.value !== filters.seniority
  ) {
    return false;
  }
  if (
    filters.skill !== null &&
    !skillTags(job).includes(filters.skill.trim().toLowerCase())
  ) {
    return false;
  }
  if (
    filters.occupation !== null &&
    !jobOccupation(job)?.code.startsWith(filters.occupation)
  ) {
    return false;
  }
  if (filters.techOnly && !isTechJob(job)) {
    return false;
  }
  if (
    filters.license &&
    !(jobLicenses(job) as string[]).includes(filters.license)
  ) {
    return false;
  }
  if (filters.shift && !jobShifts(job).includes(filters.shift)) {
    return false;
  }
  // One that doesn't say its hours stays: whoever asks can find out.
  if (filters.withoutShifts?.some((shift) => jobShifts(job).includes(shift))) {
    return false;
  }
  if (filters.entryLevel && job.facts.entryLevel === null) {
    return false;
  }
  return true;
}
