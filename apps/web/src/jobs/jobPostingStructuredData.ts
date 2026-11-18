import { jobDeadline } from "./facts";
import { isWnyLocationText, trailingWnyPlace, usStateCode } from "./geography";
import { isUsEligible } from "./jobScope";
import { isPlausibleJobPay } from "./payPlausibility";
import { jobPostalCode } from "./postalCodes";
import {
  BENEFIT_LABELS,
  LICENSE_LABELS,
  SHIFT_LABELS,
} from "./postingStatements";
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

/** What the page knows about the employer and posting beyond the record. */
export interface JobPostingContext {
  /**
   * When Buffalo Projects first saw the posting: `datePosted` when the
   * source states no posting date (Calspan's board states none).
   */
  readonly firstSeenAt?: string | null;
  /** The employer's own site or careers page, as `hiringOrganization.sameAs`. */
  readonly sameAs?: string | null;
  /** An absolute URL to the employer's own logo, never a job board's. */
  readonly logo?: string | null;
}

/** A street line such as "10 Main St"; parsed locations also put city lists here. */
const STREET_ADDRESS = /^\d+[A-Za-z]?\s+\S/u;

/** Google reads ISO 8601 dates only. */
function isoDate(value: string | null): string | undefined {
  return value && /^\d{4}-\d{2}-\d{2}/u.test(value) ? value : undefined;
}

/** "Buffalo NY" as one city field, as Highmark's board sends it. */
const CITY_WITH_STATE = /^(.+?),?\s+(?:NY|New York)$/u;

/** The city, when the posting names one rather than a building or campus. */
function locality(job: PublishedJob): string | null {
  const { city: rawCity, region } = job.location;
  const joined = rawCity ? CITY_WITH_STATE.exec(rawCity) : null;
  const city = joined?.[1] ?? rawCity;
  if (!city) {
    return null;
  }
  return joined || usStateCode(region ?? "") || trailingWnyPlace(city) === city
    ? city
    : null;
}

/** New York State, named in the listing's location or the source's coverage. */
const NAMES_NEW_YORK = /\bNY\b|\bNew York\b/u;
const COVERS_NEW_YORK_STATE = /\bNew York State\b/u;

/**
 * The state, as the posting or its source states it. A location naming NY
 * ("Buffalo NY, 1 Seneca St") states it; so does a source whose stated
 * coverage is New York State (Roswell Park's board lists sites such as
 * "Power Plant" or "901 Washington" with no town). Nothing else implies it.
 */
function stateRegion(job: PublishedJob): string | undefined {
  const { region, city, original, display } = job.location;
  const stated = usStateCode(region ?? "");
  if (stated) {
    return stated;
  }
  const named = [city, original, display].some(
    (text) => text && NAMES_NEW_YORK.test(text),
  );
  return named || COVERS_NEW_YORK_STATE.test(job.source.geography ?? "")
    ? "NY"
    : undefined;
}

/** A street line, wherever the source put it. */
function streetAddress(job: PublishedJob): string | undefined {
  const { address, region } = job.location;
  return [address, usStateCode(region ?? "") ? null : region].find(
    (line): line is string => Boolean(line && STREET_ADDRESS.test(line)),
  );
}

/**
 * The posting's address, from what the posting or its source states only
 * (see stateRegion). A stated US state implies the US. The ZIP is the
 * source's, else one the posting fixes (see postalCodes.ts). Fields that are
 * not known are left out, and an address with none is no address at all.
 */
function place(job: PublishedJob, descriptionHtml: string | null) {
  const region = stateRegion(job);
  const town = locality(job);
  const address = Object.fromEntries(
    Object.entries({
      streetAddress: streetAddress(job),
      addressLocality: town ?? undefined,
      addressRegion: region,
      postalCode: jobPostalCode(
        job.location.postalCode,
        town,
        region,
        descriptionHtml,
      ),
      addressCountry: job.location.country ?? (region ? "US" : undefined),
    }).filter(([, value]) => value !== undefined),
  );
  return Object.keys(address).length > 0
    ? {
        "@type": "Place",
        address: { "@type": "PostalAddress", ...address },
      }
    : undefined;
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
  descriptionHtml: string | null,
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
  return !applicants || inWny ? place(job, descriptionHtml) : undefined;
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

const EDUCATION_CATEGORIES: Record<
  NonNullable<PublishedJob["facts"]["requiredDegree"]>["value"],
  string
> = {
  high_school: "high school",
  associate: "associate degree",
  bachelor: "bachelor degree",
  master: "postgraduate degree",
  doctorate: "postgraduate degree",
};

const NO_EXPERIENCE =
  /\bno\b[^.]{0,30}\bexperience\b|\bexperience\b[^.]{0,10}\bnot\b/iu;

/**
 * schema.org fields for what the posting states about the work: hours,
 * benefits, education, experience, credentials and a sign-on bonus. Each is
 * built only from a quote-backed fact, so a silent posting sends none.
 */
function statedFields(job: PublishedJob) {
  const { facts } = job;
  const hours = facts.hoursPerWeek?.value;
  const workHours = [
    ...facts.shifts.map((shift) => SHIFT_LABELS[shift.value]),
    ...(hours
      ? [
          hours.min === hours.max
            ? `${hours.min} hours per week`
            : `${hours.min}–${hours.max} hours per week`,
        ]
      : []),
  ].join(", ");
  const degree = facts.requiredDegree?.value;
  const years = facts.experience?.value.minYears;
  const months =
    years !== undefined
      ? Math.round(years * 12)
      : facts.entryLevel?.quote && NO_EXPERIENCE.test(facts.entryLevel.quote)
        ? 0
        : undefined;
  const bonus = facts.signOnBonus?.value;
  return {
    workHours: workHours || undefined,
    jobBenefits: facts.benefits.length
      ? facts.benefits
          .map((benefit) => BENEFIT_LABELS[benefit.value])
          .join(", ")
      : undefined,
    educationRequirements: degree
      ? {
          "@type": "EducationalOccupationalCredential",
          credentialCategory: EDUCATION_CATEGORIES[degree],
        }
      : undefined,
    experienceRequirements:
      months === undefined
        ? undefined
        : {
            "@type": "OccupationalExperienceRequirements",
            monthsOfExperience: months,
          },
    qualifications: facts.licenses.length
      ? `Required: ${facts.licenses.map((license) => LICENSE_LABELS[license.value]).join(", ")}`
      : undefined,
    incentiveCompensation: bonus
      ? `${bonus.upTo ? "Sign-on bonus up to" : "Sign-on bonus of"} $${bonus.amount.toLocaleString("en-US")}`
      : undefined,
  };
}

/**
 * Google for Jobs reads this. It needs the posting's full text, so a job the
 * source sent no description for gets none. `datePosted` is the employer's
 * date, else the day Buffalo Projects first saw the posting, which is no
 * earlier than the real one.
 */
export function jobPostingStructuredData(
  job: PublishedJob,
  pageUrl: string,
  descriptionHtml: string | null,
  organization: JobPostingOrganization | null,
  context: JobPostingContext = {},
) {
  const datePosted =
    isoDate(job.postedAt) ?? isoDate(context.firstSeenAt ?? null);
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
    hiringOrganization: {
      "@type": "Organization",
      ...(organization ?? { name: employer ?? undefined }),
      sameAs: context.sameAs ?? undefined,
      logo: context.logo ?? undefined,
    },
    identifier: job.externalId
      ? {
          "@type": "PropertyValue",
          name: employer ?? undefined,
          value: job.externalId,
        }
      : undefined,
    jobLocation: remote
      ? remotePlace(job, applicants, descriptionHtml)
      : place(job, descriptionHtml),
    jobLocationType: remote ? "TELECOMMUTE" : undefined,
    applicantLocationRequirements: remote ? applicants : undefined,
    baseSalary: baseSalary(job),
    ...statedFields(job),
    directApply: false,
    url: pageUrl,
  };
}
