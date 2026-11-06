import { isJobEvidenceCurrent } from "./activeEvidence";
import {
  buildJobCollections,
  employerName,
  isIndexableCollection,
  jobSlug,
  publicCityName,
} from "./publicPresentation";
import {
  PUBLISHED_JOBS_SNAPSHOT,
  type PublishedJob,
  type PublishedJobsSnapshot,
} from "./publishedSnapshot";
import { getPublicJobs, isKnownPublicJob, readPublicJobs } from "./read";

export const PUBLIC_JOBS = getPublicJobs();

/** Safely admitted slugs, including listings whose source evidence has aged. */
export function getKnownJobSlugs(
  now: Date | string = new Date(),
  snapshot: PublishedJobsSnapshot = PUBLISHED_JOBS_SNAPSHOT,
): string[] {
  return snapshot.jobs.filter((job) => isKnownPublicJob(job, now)).map(jobSlug);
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

export const EMPLOYER_COLLECTIONS = buildJobCollections(
  PUBLIC_JOBS,
  employerName,
);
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

export function readJobCollections(
  now: Date | string = new Date(),
  snapshot: PublishedJobsSnapshot = PUBLISHED_JOBS_SNAPSHOT,
) {
  const jobs = readPublicJobs(now, snapshot).jobs;
  const employers = buildJobCollections(jobs, employerName);
  const cities = buildJobCollections(jobs, publicCityName);
  const sectors = buildJobCollections(jobs, (job) => job.sector);
  return {
    employers,
    cities,
    sectors,
    indexableEmployers: employers.filter(isIndexableCollection),
    indexableCities: cities.filter(isIndexableCollection),
    indexableSectors: sectors.filter(isIndexableCollection),
  };
}
