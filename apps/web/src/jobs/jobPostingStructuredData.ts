import { jobDeadline } from "./facts";
import { trailingWnyPlace, usStateCode } from "./geography";
import { isPlausibleJobPay } from "./payPlausibility";
import type { EmploymentType, PublishedJob } from "./schema";

/** Google's JobPosting employmentType values; unlisted types are omitted. */
const EMPLOYMENT_TYPES: Partial<Record<EmploymentType, string>> = {
  full_time: "FULL_TIME",
  part_time: "PART_TIME",
  temporary: "TEMPORARY",
  seasonal: "TEMPORARY",
  contract: "CONTRACTOR",
  internship: "INTERN",
  fellowship: "OTHER",
  per_diem: "PER_DIEM",
  civil_service: "OTHER",
};

const PAY_UNITS = {
  hour: "HOUR",
  day: "DAY",
  week: "WEEK",
  month: "MONTH",
  year: "YEAR",
} as const;

export interface JobPostingOrganization {
  readonly "@id": string;
  readonly name: string;
  readonly url: string;
}

/** A street line such as "10 Main St"; parsed locations also put city lists here. */
const STREET_ADDRESS = /^\d+[A-Za-z]?\s+\S/u;

/** Google reads ISO 8601 dates only. */
function isoDate(value: string | null): string | undefined {
  return value && /^\d{4}-\d{2}-\d{2}/u.test(value) ? value : undefined;
}

/** The city, when the posting names one rather than a building or campus. */
function locality(job: PublishedJob): string | null {
  const { city, region } = job.location;
  if (!city) {
    return null;
  }
  return usStateCode(region ?? "") || trailingWnyPlace(city) === city
    ? city
    : null;
}

/**
 * The posting's address, from what the source states only. A stated US state
 * implies the US; nothing else is filled in, even though every published
 * posting is placed in Western New York.
 */
function place(job: PublishedJob) {
  const region = usStateCode(job.location.region ?? "") ?? undefined;
  return {
    "@type": "Place",
    address: {
      "@type": "PostalAddress",
      streetAddress:
        job.location.address && STREET_ADDRESS.test(job.location.address)
          ? job.location.address
          : undefined,
      addressLocality: locality(job) ?? undefined,
      addressRegion: region,
      postalCode: job.location.postalCode ?? undefined,
      addressCountry: job.location.country ?? (region ? "US" : undefined),
    },
  };
}

/**
 * A range stays a range; a single stated bound stays a bound ("from $X" is a
 * minValue, "up to $X" a maxValue). Only min equal to max is an exact value.
 */
function baseSalary(job: PublishedJob) {
  const pay = job.facts.pay?.value;
  // Google reads baseSalary as the employer's offer; a value no rate could
  // be ($0, a misparsed "$62–$353.20 a year") is omitted, never sent.
  if (!pay || !isPlausibleJobPay(pay)) {
    return undefined;
  }
  const exact = pay.min !== null && pay.min === pay.max;
  return {
    "@type": "MonetaryAmount",
    currency: pay.currency,
    value: {
      "@type": "QuantitativeValue",
      value: exact ? pay.min : undefined,
      minValue: exact ? undefined : (pay.min ?? undefined),
      maxValue: exact ? undefined : (pay.max ?? undefined),
      unitText: PAY_UNITS[pay.period],
    },
  };
}

/**
 * Google for Jobs reads this. It needs the posting's full text, so a job the
 * source sent no description for gets none.
 */
export function jobPostingStructuredData(
  job: PublishedJob,
  pageUrl: string,
  descriptionHtml: string | null,
  organization: JobPostingOrganization | null,
) {
  const datePosted = isoDate(job.postedAt);
  if (!descriptionHtml || !job.title || !datePosted) {
    return null;
  }
  const employer = job.employer ?? job.source.organization;
  const workMode = job.facts.workMode?.value ?? job.workMode;
  const remote = workMode === "remote";
  return {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: job.title,
    description: descriptionHtml,
    datePosted,
    validThrough: isoDate(jobDeadline(job)),
    employmentType: EMPLOYMENT_TYPES[job.employmentType],
    hiringOrganization: organization
      ? { "@type": "Organization", ...organization }
      : { "@type": "Organization", name: employer ?? undefined },
    identifier: job.externalId
      ? {
          "@type": "PropertyValue",
          name: employer ?? undefined,
          value: job.externalId,
        }
      : undefined,
    // A remote posting with no named city is anywhere; one with a city is
    // tied to that place as well.
    jobLocation: remote && !locality(job) ? undefined : place(job),
    jobLocationType: remote ? "TELECOMMUTE" : undefined,
    // Only a country the posting states; remote is not assumed to mean US.
    applicantLocationRequirements:
      remote && job.location.country
        ? { "@type": "Country", name: job.location.country }
        : undefined,
    baseSalary: baseSalary(job),
    // Applications continue on the employer's own listing.
    directApply: false,
    url: pageUrl,
  };
}
