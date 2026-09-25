import {
  PAY_PERIODS,
  type Compensation,
  type JobFacts,
  type JobPay,
  type JobPosting,
  type PublishedJob,
  type WorkMode,
} from "./schema";

/** Facts read from the description text; hiring-system fields are layered on top. */
export type DescriptionFacts = Omit<JobFacts, "descriptionHash">;

export const NO_DESCRIPTION_FACTS: DescriptionFacts = {
  pay: null,
  degree: null,
  experience: null,
  workMode: null,
  seniority: null,
  skills: [],
};

function isPayPeriod(value: string): value is JobPay["period"] {
  return (PAY_PERIODS as readonly string[]).includes(value);
}

function sourceFieldPay(compensation: Compensation | null): JobFacts["pay"] {
  if (
    compensation === null ||
    compensation.provenance === "estimated" ||
    (compensation.min === null && compensation.max === null) ||
    compensation.currency === null ||
    !isPayPeriod(compensation.period)
  ) {
    return null;
  }
  return {
    value: {
      min: compensation.min,
      max: compensation.max,
      period: compensation.period,
      currency: compensation.currency,
    },
    quote: compensation.original,
    origin: "source-field",
  };
}

/**
 * Facts the hiring system states in its own fields. These never need a model:
 * a Workday or Consider pay range is structured data, not prose.
 */
export function sourceFieldFacts(posting: JobPosting): JobFacts {
  return {
    descriptionHash: null,
    pay: sourceFieldPay(posting.compensation),
    degree: null,
    experience: null,
    workMode:
      posting.workMode === "unknown"
        ? null
        : { value: posting.workMode, quote: null, origin: "source-field" },
    seniority: null,
    skills: [],
  };
}

/** The part of stored facts that came from the description. */
export function descriptionFactsOf(facts: JobFacts): DescriptionFacts {
  const fromDescription = <T extends { origin: string } | null>(field: T) =>
    field?.origin === "description" ? field : null;
  return {
    pay: fromDescription(facts.pay),
    degree: facts.degree,
    experience: facts.experience,
    workMode: fromDescription(facts.workMode),
    seniority: facts.seniority,
    skills: facts.skills,
  };
}

/** Hiring-system fields win; the description only fills gaps. */
export function combineFacts(
  posting: JobPosting,
  description: DescriptionFacts,
  descriptionHash: string | null,
): JobFacts {
  const fields = sourceFieldFacts(posting);
  return {
    descriptionHash,
    pay: fields.pay ?? description.pay,
    degree: description.degree,
    experience: description.experience,
    workMode: fields.workMode ?? description.workMode,
    seniority: description.seniority,
    skills: description.skills,
  };
}

export function publishedJob(
  posting: JobPosting,
  checkedAt: string,
  evidenceBasis: PublishedJob["evidenceBasis"],
): PublishedJob {
  return {
    ...posting,
    checkedAt,
    evidenceBasis,
    facts: sourceFieldFacts(posting),
  };
}

// ━━━ Reads used by search and filters ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export function factWorkMode(job: PublishedJob): WorkMode {
  return job.facts.workMode?.value ?? job.workMode;
}

const ANNUAL_FACTOR: Record<JobPay["period"], number> = {
  hour: 2080,
  day: 260,
  week: 52,
  month: 12,
  year: 1,
};

/** Disclosed minimum pay converted to a year (2080 hours), or null. */
export function annualMinimumPay(job: PublishedJob): number | null {
  const pay = job.facts.pay?.value;
  return pay?.min == null ? null : pay.min * ANNUAL_FACTOR[pay.period];
}

/**
 * True when the posting says a degree is not needed, only preferred, or
 * replaceable by experience, or asks for no more than a high school diploma.
 * Postings that say nothing about education do not match.
 */
export function noDegreeRequired(job: PublishedJob): boolean {
  const degree = job.facts.degree?.value;
  return (
    degree !== undefined &&
    (degree.requirement !== "required" || degree.level === "high_school")
  );
}

export function skillTags(job: PublishedJob): string[] {
  return job.facts.skills.map((skill) => skill.value);
}

export interface JobFactFilters {
  workMode: WorkMode | null;
  /** Minimum disclosed pay, in `payPeriod` when given. */
  minPay: number | null;
  payPeriod: string | null;
  payDisclosed: boolean;
  noDegreeRequired: boolean;
  /** A skill tag, matched case-insensitively. */
  skill: string | null;
}

/** The fact filters shared by the jobs API, search service, and MCP. */
export function matchesFactFilters(
  job: PublishedJob,
  filters: JobFactFilters,
): boolean {
  const pay = job.facts.pay?.value ?? null;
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
    filters.skill !== null &&
    !skillTags(job).includes(filters.skill.trim().toLowerCase())
  ) {
    return false;
  }
  return true;
}
