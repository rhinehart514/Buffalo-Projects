import { isJobEvidenceCurrent } from "./activeEvidence";
import { postedJobKeyIn } from "./jobSlugs";
import {
  buildJobCollections,
  employerName,
  isIndexableCollection,
  jobSlug,
  publicCityName,
  sectorCollectionValue,
} from "./publicPresentation";
import {
  PUBLISHED_JOBS_SNAPSHOT,
  type PublishedJob,
  type PublishedJobsSnapshot,
} from "./publishedSnapshot";
import { isKnownPublicJob, readPublicJobs } from "./read";

/**
 * Safely admitted slugs, including listings whose source evidence has aged.
 * Every caller passes the snapshot; the default only serves scripts/build-job-redirects.ts,
 * which isn't typechecked and still calls without one.
 */
export const getKnownJobSlugs: (
  now: Date | string,
  snapshot: PublishedJobsSnapshot,
) => string[] = (now, snapshot = PUBLISHED_JOBS_SNAPSHOT) =>
  snapshot.jobs.filter((job) => isKnownPublicJob(job, now)).map(jobSlug);

let slugIndex: {
  snapshot: PublishedJobsSnapshot;
  bySlug: ReadonlyMap<string, PublishedJob>;
} | null = null;

/** One slug lookup per snapshot, rebuilt only when Organizations change what is listed. */
function jobsBySlug(
  snapshot: PublishedJobsSnapshot,
): ReadonlyMap<string, PublishedJob> {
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
  now: Date | string,
  snapshot: PublishedJobsSnapshot,
): PublishedJob | null {
  const bySlug = jobsBySlug(snapshot);
  const job = bySlug.get(slug) ?? bySlug.get(postedJobKeyIn(slug) ?? slug);
  return job && isKnownPublicJob(job, now) ? job : null;
}

export function findPublicJob(
  slug: string,
  now: Date | string,
  snapshot: PublishedJobsSnapshot,
): PublishedJob | null {
  const job = findKnownJob(slug, now, snapshot);
  return job && isJobEvidenceCurrent(job.checkedAt, now) ? job : null;
}

export function readJobCollections(
  now: Date | string,
  snapshot: PublishedJobsSnapshot,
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
