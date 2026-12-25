import type { ReportedJob } from "./submit";

import { findKnownJob } from "@/jobs/publicIndex";
import { employerName, jobSlug } from "@/jobs/publicPresentation";
import type { PublishedJobsSnapshot } from "@/jobs/publishedSnapshot";

/**
 * The employer and source a report is filed against, read from the published
 * snapshot. The job page sends its slug; API clients and agents send the `id`
 * that /api/jobs and the Jobs MCP return. A caller never supplies the
 * employer or source.
 */
export function findReportedJob(
  slugOrId: string,
  now: Date | string,
  snapshot: PublishedJobsSnapshot,
): ReportedJob | null {
  const byId = snapshot.jobs.find((job) => job.id === slugOrId);
  const job =
    findKnownJob(slugOrId, now, snapshot) ??
    (byId ? findKnownJob(jobSlug(byId), now, snapshot) : null);
  return job
    ? {
        slug: jobSlug(job),
        recordId: job.id,
        employer: employerName(job),
        sourceId: job.sourceId,
        sourceOrganization: job.source.organization,
      }
    : null;
}
