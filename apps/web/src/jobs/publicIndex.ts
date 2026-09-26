import {
  isJobEvidenceCurrent,
  isPostingActiveAtRead,
} from "@/jobs/activeEvidence";
import {
  PUBLISHED_JOBS_SNAPSHOT,
  type PublishedJob,
  type PublishedJobsSnapshot,
} from "@/jobs/publishedSnapshot";
import { normalizeSafeUrl } from "@/jobs/urlSafety";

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

const WNY_LOCATION_PATTERN =
  /\b(buffalo|western new york|wny|niagara|erie county|amherst|cheektowaga|tonawanda|east aurora|orchard park|west seneca|williamsville|getzville|lewiston|lockport|fredonia|sanborn|alden|blasdell|grand island)\b/i;

function hasRegionalPublicationEvidence(job: PublishedJob): boolean {
  if (!job.sourceId.startsWith("43north-jobs-")) {
    return true;
  }
  return WNY_LOCATION_PATTERN.test(
    [
      job.location.original,
      job.location.display,
      job.location.city,
      job.location.region,
    ]
      .filter(Boolean)
      .join(" "),
  );
}

/**
 * The one publication gate for public job routes and derived collections.
 *
 * A job must have current source evidence, remain inside its published
 * deadline, and expose enough source identity for a person to continue at the
 * authoritative listing. Regional evidence keeps the 43North board scoped to
 * openings it actually identifies as Buffalo or WNY.
 */
export function isPublicJobActive(
  job: PublishedJob,
  now: Date | string = new Date(),
): boolean {
  return Boolean(
    isKnownPublicJob(job, now) && isJobEvidenceCurrent(job.checkedAt, now),
  );
}

/** Admission checks that remain required when an expired known route is read. */
export function isKnownPublicJob(
  job: PublishedJob,
  now: Date | string = new Date(),
): boolean {
  return Boolean(
    isPostingActiveAtRead(job, now) &&
    job.title?.trim() &&
    (job.employer ?? job.source.organization)?.trim() &&
    normalizeSafeUrl(job.applicationUrl ?? job.url ?? job.source.sourceUrl) &&
    hasRegionalPublicationEvidence(job),
  );
}

export function getPublicJobs(now: Date | string = new Date()): PublishedJob[] {
  return PUBLISHED_JOBS_SNAPSHOT.jobs.filter((job) =>
    isPublicJobActive(job, now),
  );
}

/** Safely admitted slugs, including listings whose source evidence has aged. */
export function getKnownJobSlugs(
  now: Date | string = new Date(),
  snapshot: PublishedJobsSnapshot = PUBLISHED_JOBS_SNAPSHOT,
): string[] {
  return snapshot.jobs.filter((job) => isKnownPublicJob(job, now)).map(jobSlug);
}

export interface PublicJobsEvidenceStatus {
  readonly checkedAt: string | null;
  readonly status: "current" | "partial" | "expired" | "empty";
  readonly current: boolean;
  readonly currentPostingCount: number;
  readonly expiredPostingCount: number;
  readonly sourceCount: number;
  readonly healthySourceCount: number;
  readonly staleSourceCount: number;
}

/** Read-time evidence state for surfaces that must explain an expired corpus. */
export function getPublicJobsEvidenceStatus(
  now: Date | string = new Date(),
  snapshot: PublishedJobsSnapshot = PUBLISHED_JOBS_SNAPSHOT,
): PublicJobsEvidenceStatus {
  const checkedAt =
    snapshot.jobs
      .filter((job) => isKnownPublicJob(job, now))
      .map((job) => job.checkedAt)
      .filter((value) => !Number.isNaN(new Date(value).getTime()))
      .sort((left, right) => right.localeCompare(left))[0] ?? null;
  const currentPostingCount = snapshot.jobs.filter((job) =>
    isPublicJobActive(job, now),
  ).length;
  const expiredPostingCount = snapshot.jobs.filter(
    (job) =>
      isKnownPublicJob(job, now) && !isJobEvidenceCurrent(job.checkedAt, now),
  ).length;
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
    currentPostingCount > 0
      ? expiredPostingCount > 0
        ? "partial"
        : "current"
      : expiredPostingCount > 0
        ? "expired"
        : "empty";
  return {
    checkedAt,
    status,
    current: currentPostingCount > 0,
    currentPostingCount,
    expiredPostingCount,
    sourceCount: snapshot.sourceRuns.length,
    healthySourceCount,
    staleSourceCount,
  };
}

export const PUBLIC_JOBS = getPublicJobs();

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
    Boolean(job.deadline),
  ].filter(Boolean).length;
}

export const MIN_INDEXABLE_JOB_FACTS = 7;

export function isIndexableJob(job: PublishedJob): boolean {
  return jobIndexQuality(job) >= MIN_INDEXABLE_JOB_FACTS;
}

export const INDEXABLE_JOBS = PUBLIC_JOBS.filter(isIndexableJob);

const JOBS_BY_SLUG = new Map(
  PUBLISHED_JOBS_SNAPSHOT.jobs.map((job) => [jobSlug(job), job]),
);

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
  return job && isPublicJobActive(job, now) ? job : null;
}

export function employerName(job: PublishedJob): string {
  return job.employer ?? job.source.organization ?? "Official source";
}

export function locationName(job: PublishedJob): string {
  return job.location.display ?? job.location.original ?? "Location not listed";
}

/**
 * Public-safe location label for shared surfaces and distribution adapters.
 * Street addresses and postal codes remain outside compiled public payloads.
 */
export function publicLocationName(job: PublishedJob): string {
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
const PUBLIC_CITY_NAMES = new Set([
  "Alden",
  "Amherst",
  "Blasdell",
  "Buffalo",
  "Cheektowaga",
  "East Aurora",
  "Fredonia",
  "Getzville",
  "Grand Island",
  "Lewiston",
  "Niagara Falls",
  "North Tonawanda",
  "Orchard Park",
  "Sanborn",
  "West Seneca",
  "Williamsville",
]);

export function publicCityName(job: PublishedJob): string | null {
  const city = job.location.city;
  return city && PUBLIC_CITY_NAMES.has(city) ? city : null;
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
