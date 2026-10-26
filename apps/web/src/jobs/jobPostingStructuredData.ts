import { jobDeadline } from "./facts";
import { isWnyLocationText, trailingWnyPlace, usStateCode } from "./geography";
import { isUsEligible } from "./jobScope";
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
 * Google: a 100% remote posting needs at least one country applicants may
 * live in (`applicantLocationRequirements`), or a `jobLocation` country.
 * Only a country the posting states or names; remote is never assumed to
 * mean the US. https://developers.google.com/search/docs/appearance/structured-data/job-posting
 * (checked 2026-10-19; page updated 2026-09-08).
 */
function applicantCountry(job: PublishedJob) {
  if (isUsEligible(job.location)) {
    return { "@type": "Country", name: "USA" } as const;
  }
  const country = job.location.country?.trim();
  return country ? ({ "@type": "Country", name: country } as const) : undefined;
}

/**
 * With an applicant country, `jobLocation` is optional. It is kept only for a
 * WNY office the posting names; a remote role listing other cities ("New
 * York; Chicago; Boston") is not tied to any of them. Without an applicant
 * country, a named city is the only country source Google has.
 */
function remotePlace(
  job: PublishedJob,
  applicants: ReturnType<typeof applicantCountry>,
) {
  if (!locality(job)) {
    return undefined;
  }
  const { original, display, city, region } = job.location;
  const inWny = isWnyLocationText(
    [original, display, [city, region].filter(Boolean).join(", ")]
      .filter(Boolean)
      .join("; "),
  );
  return !applicants || inWny ? place(job) : undefined;
}

/**
 * A range stays a range; a single stated bound stays a bound ("from $X" is a
 * minValue, "up to $X" a maxValue). Only min equal to max is an exact value.
 */
function baseSalary(job: PublishedJob) {
  const fact = job.facts.pay;
  const pay = fact?.value;
  // Google reads baseSalary as the employer's offer: only the hiring
  // system's disclosed pay field or a quoted line of the employer's posting.
  // A value no rate could be ($0, a misparsed "$62–$353.20 a year") is
  // omitted, never sent.
  if (
    !fact ||
    !pay ||
    (fact.origin !== "source-field" && !fact.quote) ||
    !isPlausibleJobPay(pay)
  ) {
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
  const applicants = remote ? applicantCountry(job) : undefined;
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
    jobLocation: remote ? remotePlace(job, applicants) : place(job),
    jobLocationType: remote ? "TELECOMMUTE" : undefined,
    applicantLocationRequirements: remote ? applicants : undefined,
    baseSalary: baseSalary(job),
    // Applications continue on the employer's own listing.
    directApply: false,
    url: pageUrl,
  };
}
