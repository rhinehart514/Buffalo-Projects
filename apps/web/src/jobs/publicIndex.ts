import { jobDeadline } from "./facts";
import { isStandaloneWnyPlace, usStateCode } from "./geography";
import { isInCoverage, jobScope } from "./jobScope";
import { findWnyMunicipality } from "./wnyMunicipalities";

import {
  isJobEvidenceCurrent,
  isPostingActiveAtRead,
} from "@/jobs/activeEvidence";
import {
  PUBLISHED_JOBS_SNAPSHOT,
  type PublishedJob,
  type PublishedJobsSnapshot,
} from "@/jobs/publishedSnapshot";

const SLUG_LIMIT = 72;

function slugify(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, SLUG_LIMIT)
    .replace(/-+$/g, "");
}

function stableHash(value: string): string {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

function stableIdentity(job: PublishedJob): string {
  return [
    job.sourceId,
    job.externalId,
    job.id,
    job.duplicateClusteringKey,
    job.applicationUrl,
  ]
    .filter(Boolean)
    .join(":");
}

export function jobSlug(job: PublishedJob): string {
  const employer = job.employer ?? job.source.organization ?? "buffalo";
  const title = job.title ?? "opening";
  const readable = slugify(`${employer}-${title}`) || "opening";
  return `${readable}-${stableHash(stableIdentity(job))}`;
}

export function jobPath(job: PublishedJob): string {
  return `/jobs/${jobSlug(job)}`;
}

export function collectionSlug(value: string): string {
  return slugify(value) || stableHash(value);
}

/**
 * The one publication gate for public job routes and derived collections.
 *
 * A job must have current source evidence, remain inside its published
 * deadline, and expose enough source identity for a person to continue at the
 * authoritative listing. Coverage (`isInCoverage`) keeps the corpus to WNY
 * openings plus US-remote openings at WNY companies.
 */
export function isPublicJobActive(
  job: PublishedJob,
  now: Date | string = new Date(),
): boolean {
  return isJobEvidenceCurrent(job.checkedAt, now) && isKnownPublicJob(job, now);
}

/**
 * Admission checks that stay required when a known route is read after its
 * source evidence has aged out of the public window.
 */
export function isKnownPublicJob(
  job: PublishedJob,
  now: Date | string = new Date(),
): boolean {
  return Boolean(
    isPostingActiveAtRead(job, now) &&
    job.title?.trim() &&
    (job.employer ?? job.source.organization)?.trim() &&
    (job.applicationUrl ?? job.url ?? job.source.sourceUrl)?.trim() &&
    isInCoverage(job),
  );
}

export interface PublicJobsEvidenceStatus {
  readonly checkedAt: string | null;
  readonly status: "current" | "partial" | "expired" | "empty";
  readonly currentPostingCount: number;
  readonly expiredPostingCount: number;
  readonly healthySourceCount: number;
  readonly staleSourceCount: number;
}

export interface PublicJobsRead {
  readonly jobs: PublishedJob[];
  readonly evidence: PublicJobsEvidenceStatus;
}

/**
 * One pass over the snapshot: the publishable jobs, plus the read-time
 * evidence state surfaces need to explain an aged or empty corpus.
 */
export function readPublicJobs(
  now: Date | string = new Date(),
  snapshot: PublishedJobsSnapshot = PUBLISHED_JOBS_SNAPSHOT,
): PublicJobsRead {
  const known = snapshot.jobs.filter((job) => isKnownPublicJob(job, now));
  const jobs = known.filter((job) => isJobEvidenceCurrent(job.checkedAt, now));
  const expiredPostingCount = known.length - jobs.length;
  const checkedAt =
    known
      .map((job) => job.checkedAt)
      .filter((value) => !Number.isNaN(new Date(value).getTime()))
      .sort((left, right) => right.localeCompare(left))[0] ?? null;
  const healthySourceCount = snapshot.sourceRuns.filter(
    (run) =>
      run.status === "healthy" &&
      isJobEvidenceCurrent(run.lastSuccessfulAt, now),
  ).length;
  const staleSourceCount = snapshot.sourceRuns.filter(
    (run) =>
      run.lastSuccessfulAt !== null &&
      !isJobEvidenceCurrent(run.lastSuccessfulAt, now),
  ).length;
  const status =
    jobs.length > 0
      ? expiredPostingCount > 0
        ? "partial"
        : "current"
      : expiredPostingCount > 0
        ? "expired"
        : "empty";
  return {
    jobs,
    evidence: {
      checkedAt,
      status,
      currentPostingCount: jobs.length,
      expiredPostingCount,
      healthySourceCount,
      staleSourceCount,
    },
  };
}

export function getPublicJobs(now: Date | string = new Date()): PublishedJob[] {
  return readPublicJobs(now).jobs;
}

export const PUBLIC_JOBS = getPublicJobs();

/** Safely admitted slugs, including listings whose source evidence has aged. */
export function getKnownJobSlugs(
  now: Date | string = new Date(),
  snapshot: PublishedJobsSnapshot = PUBLISHED_JOBS_SNAPSHOT,
): string[] {
  return snapshot.jobs.filter((job) => isKnownPublicJob(job, now)).map(jobSlug);
}

/** Read-time evidence state for surfaces that must explain an expired corpus. */
export function getPublicJobsEvidenceStatus(
  now: Date | string = new Date(),
  snapshot: PublishedJobsSnapshot = PUBLISHED_JOBS_SNAPSHOT,
): PublicJobsEvidenceStatus {
  return readPublicJobs(now, snapshot).evidence;
}

/**
 * Search pages need enough independently published facts to be useful without
 * pretending Buffalo Projects has the employer's full job description.
 */
export function jobIndexQuality(job: PublishedJob): number {
  return [
    Boolean(job.title),
    Boolean(employerName(job)),
    Boolean(job.location.display ?? job.location.original),
    Boolean(applicationUrl(job)),
    Boolean(job.checkedAt),
    Boolean(job.compensation),
    job.employmentType !== "unknown",
    job.workMode !== "unknown",
    Boolean(job.postedAt),
    Boolean(jobDeadline(job)),
  ].filter(Boolean).length;
}

export const MIN_INDEXABLE_JOB_FACTS = 7;

export function isIndexableJob(job: PublishedJob): boolean {
  return jobIndexQuality(job) >= MIN_INDEXABLE_JOB_FACTS;
}

/**
 * A page carrying the posting's full text has substance of its own. Without
 * it, a page earns indexing only by listing enough facts. `descriptions` is
 * the set of job ids with published full text.
 */
export function hasIndexableJobPage(
  job: PublishedJob,
  descriptions: { has(id: string): boolean },
): boolean {
  return (job.id !== null && descriptions.has(job.id)) || isIndexableJob(job);
}

const JOBS_BY_SLUG = new Map(
  PUBLISHED_JOBS_SNAPSHOT.jobs.map((job) => [jobSlug(job), job]),
);

/** A safely admitted job, even when its source evidence has aged out. */
export function findKnownJob(
  slug: string,
  now: Date | string = new Date(),
): PublishedJob | null {
  const job = JOBS_BY_SLUG.get(slug);
  return job && isKnownPublicJob(job, now) ? job : null;
}

export function findPublicJob(
  slug: string,
  now: Date | string = new Date(),
): PublishedJob | null {
  const job = findKnownJob(slug, now);
  return job && isJobEvidenceCurrent(job.checkedAt, now) ? job : null;
}

export function employerName(job: PublishedJob): string {
  return job.employer ?? job.source.organization ?? "Official source";
}

export function locationName(job: PublishedJob): string {
  return job.location.display ?? job.location.original ?? "Location not listed";
}

/** How every surface labels a US-remote opening at a WNY company. */
export const REMOTE_US_LABEL = "Remote (US)";

/**
 * Public-safe location label for shared surfaces and distribution adapters.
 * Street addresses and postal codes remain outside compiled public payloads.
 */
export function publicLocationName(job: PublishedJob): string {
  if (jobScope(job) === "remote-us") {
    return REMOTE_US_LABEL;
  }
  const parts = [publicCityName(job), job.location.region, job.location.country]
    .filter((part): part is string => Boolean(part))
    .filter((part, index, values) => values.indexOf(part) === index);
  if (parts.length > 0) {
    return parts.join(", ");
  }
  return job.workMode === "remote" ? "Remote" : "Location not listed";
}

export function applicationUrl(job: PublishedJob): string | null {
  return job.applicationUrl ?? job.url ?? job.source.sourceUrl;
}

export function formatJobValue(value: string): string {
  return value
    .split("_")
    .map((part) => `${part.slice(0, 1).toUpperCase()}${part.slice(1)}`)
    .join(" ");
}

export function formatCompensation(job: PublishedJob): string {
  const compensation = job.compensation;
  if (!compensation) {
    return "Not listed";
  }
  // "Salary Range: $0.00" is an empty hiring-system field, not pay.
  const amounts = [compensation.min, compensation.max].filter(
    (value) => value !== null,
  );
  if (amounts.length > 0 && amounts.every((value) => value <= 0)) {
    return "Not listed";
  }
  if (compensation.original) {
    return compensation.original;
  }
  const currency = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: compensation.currency ?? "USD",
    maximumFractionDigits: 0,
  });
  if (compensation.min !== null && compensation.max !== null) {
    return `${currency.format(compensation.min)}–${currency.format(compensation.max)} per ${compensation.period}`;
  }
  if (compensation.min !== null) {
    return `From ${currency.format(compensation.min)} per ${compensation.period}`;
  }
  if (compensation.max !== null) {
    return `Up to ${currency.format(compensation.max)} per ${compensation.period}`;
  }
  return "Not listed";
}

export interface JobCollection {
  slug: string;
  label: string;
  jobs: PublishedJob[];
}

export function buildJobCollections(
  jobs: readonly PublishedJob[],
  readValue: (job: PublishedJob) => string | null,
): JobCollection[] {
  const grouped = new Map<string, { label: string; jobs: PublishedJob[] }>();
  for (const job of jobs) {
    const value = readValue(job)?.trim();
    if (!value) {
      continue;
    }
    const slug = collectionSlug(value);
    const existing = grouped.get(slug);
    if (existing) {
      existing.jobs.push(job);
    } else {
      grouped.set(slug, { label: value, jobs: [job] });
    }
  }
  return [...grouped.entries()]
    .map(([slug, value]) => ({ slug, ...value }))
    .sort(
      (left, right) =>
        right.jobs.length - left.jobs.length ||
        left.label.localeCompare(right.label),
    );
}

export const EMPLOYER_COLLECTIONS = buildJobCollections(
  PUBLIC_JOBS,
  employerName,
);
export const MIN_INDEXABLE_COLLECTION_JOBS = 3;

export function isIndexableCollection(collection: JobCollection): boolean {
  return collection.jobs.length >= MIN_INDEXABLE_COLLECTION_JOBS;
}
const US_COUNTRY = /^(?:us|usa|united states(?: of america)?)$/iu;

/**
 * The WNY town a posting names, in its canonical spelling, or null. Each place
 * with enough current openings gets a public location page, so the city must
 * be a listed municipality of the eight WNY counties (not "Remote", a state,
 * or New York City), in the US, and stated as New York. A posting without a
 * state still counts for the towns admission already reads as WNY on their
 * own; any other region must name New York. US-remote openings never count
 * toward a town.
 */
export function publicCityName(job: PublishedJob): string | null {
  // A remote opening is not counted on any town's page.
  if (jobScope(job) === "remote-us") {
    return null;
  }
  const { city, region, country } = job.location;
  const place = city ? findWnyMunicipality(city) : null;
  if (!place || (country && !US_COUNTRY.test(country.trim()))) {
    return null;
  }
  const state = region ? usStateCode(region) : null;
  if (state === "NY") {
    return place.name;
  }
  return state === null && isStandaloneWnyPlace(place.name) ? place.name : null;
}

export const CITY_COLLECTIONS = buildJobCollections(
  PUBLIC_JOBS,
  publicCityName,
);
export const SECTOR_COLLECTIONS = buildJobCollections(
  PUBLIC_JOBS,
  (job) => job.sector,
);
export const INDEXABLE_EMPLOYER_COLLECTIONS = EMPLOYER_COLLECTIONS.filter(
  isIndexableCollection,
);
export const INDEXABLE_CITY_COLLECTIONS = CITY_COLLECTIONS.filter(
  isIndexableCollection,
);
export const INDEXABLE_SECTOR_COLLECTIONS = SECTOR_COLLECTIONS.filter(
  isIndexableCollection,
);
