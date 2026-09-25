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

/** Disclosed minimum pay in the posting's own period, or null. */
export function disclosedPay(job: PublishedJob): JobPay | null {
  return job.facts.pay?.value ?? null;
}

/**
 * True when the posting says no degree is needed, lets experience substitute
 * for one, or asks for no more than a high school diploma.
 */
export function noDegreeRequired(job: PublishedJob): boolean {
  const degree = job.facts.degree?.value;
  return (
    degree !== undefined &&
    (degree.requirement === "not_required" || degree.level === "high_school")
  );
}

export function skillTags(job: PublishedJob): string[] {
  return job.facts.skills.map((skill) => skill.value);
}
