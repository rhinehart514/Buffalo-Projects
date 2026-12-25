import { jobOccupation } from "./facts";
import { collectionSlug, employerName, jobPath } from "./publicPresentation";
import { isIndexableJobPage } from "./publishedDescriptions";
import { nextInRing } from "./relatedJobs";
import type { PublishedJob } from "./schema";

/**
 * Openings for the same occupation at other employers, one per employer, so a
 * job page answers what the employer's own posting never does: who else in
 * Buffalo hires for this work. Empty when the posting has no occupation.
 */
export function sameWorkElsewhere(
  job: PublishedJob,
  jobs: readonly PublishedJob[],
  count = 5,
): PublishedJob[] {
  const code = jobOccupation(job)?.code;
  if (!code) {
    return [];
  }
  const own = collectionSlug(employerName(job));
  const byEmployer = new Map<string, PublishedJob>();
  for (const other of jobs) {
    const employer = collectionSlug(employerName(other));
    if (
      employer !== own &&
      !byEmployer.has(employer) &&
      jobOccupation(other)?.code === code &&
      isIndexableJobPage(other)
    ) {
      byEmployer.set(employer, other);
    }
  }
  return nextInRing([...byEmployer.values()], jobPath, jobPath(job), count);
}
