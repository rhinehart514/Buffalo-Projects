import { isJobEvidenceCurrent } from "./activeEvidence";
import { postedJobKeyIn } from "./jobSlugs";
import { currentJobsSnapshot } from "./organizationRecord";
import {
  buildJobCollections,
  employerName,
  isIndexableCollection,
  jobSlug,
  publicCityName,
  sectorCollectionValue,
} from "./publicPresentation";
import type { PublishedJob, PublishedJobsSnapshot } from "./publishedSnapshot";
import { getPublicJobs, isKnownPublicJob, readPublicJobs } from "./read";

export const PUBLIC_JOBS = getPublicJobs();

/** Safely admitted slugs, including listings whose source evidence has aged. */
export function getKnownJobSlugs(
  now: Date | string = new Date(),
  snapshot: PublishedJobsSnapshot = currentJobsSnapshot(),
): string[] {
  return snapshot.jobs.filter((job) => isKnownPublicJob(job, now)).map(jobSlug);
}

let slugIndex: {
  snapshot: PublishedJobsSnapshot;
  bySlug: ReadonlyMap<string, PublishedJob>;
} | null = null;

/** One slug lookup per snapshot, rebuilt only when Organizations change what is listed. */
function jobsBySlug(): ReadonlyMap<string, PublishedJob> {
  const snapshot = currentJobsSnapshot();
  if (slugIndex?.snapshot !== snapshot) {
    slugIndex = {
      snapshot,
      bySlug: new Map(
        snapshot.jobs.flatMap((job) => {
          const slug = jobSlug(job);
          const key = postedJobKeyIn(slug);
          // A posted job also answers to its key, so a link its employer
          // shared still opens after they reword the title.
          return key && job.organizationRecord?.posted
            ? [
                [slug, job],
                [key, job],
              ]
            : [[slug, job]];
        }),
      ),
    };
  }
  return slugIndex.bySlug;
}

/** A safely admitted job, even when its source evidence has aged out. */
export function findKnownJob(
  slug: string,
  now: Date | string = new Date(),
): PublishedJob | null {
  const job =
    jobsBySlug().get(slug) ?? jobsBySlug().get(postedJobKeyIn(slug) ?? slug);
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
export const SECTOR_COLLECTIONS = buildJobCollections(PUBLIC_JOBS, (job) =>
  sectorCollectionValue(job.sector),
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
  snapshot: PublishedJobsSnapshot = currentJobsSnapshot(),
) {
  const jobs = readPublicJobs(now, snapshot).jobs;
  const employers = buildJobCollections(jobs, employerName);
  const cities = buildJobCollections(jobs, publicCityName);
  const sectors = buildJobCollections(jobs, (job) =>
    sectorCollectionValue(job.sector),
  );
  return {
    employers,
    cities,
    sectors,
    indexableEmployers: employers.filter(isIndexableCollection),
    indexableCities: cities.filter(isIndexableCollection),
    indexableSectors: sectors.filter(isIndexableCollection),
  };
}
