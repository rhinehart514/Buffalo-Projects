import type { ReportedJob } from "./submit";

import { findKnownJob } from "@/jobs/publicIndex";
import { employerName, jobSlug } from "@/jobs/publicPresentation";
import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";

const SLUGS_BY_RECORD_ID = new Map(
  PUBLISHED_JOBS_SNAPSHOT.jobs.flatMap((job) =>
    job.id ? [[job.id, jobSlug(job)] as const] : [],
  ),
);

/**
 * The employer and source a report is filed against, read from the published
 * snapshot. The job page sends its slug; API clients and agents send the `id`
 * that /api/jobs and the Jobs MCP return. A caller never supplies the
 * employer or source.
 */
export function findReportedJob(
  slugOrId: string,
  now: Date | string = new Date(),
): ReportedJob | null {
  const job =
    findKnownJob(slugOrId, now) ??
    findKnownJob(SLUGS_BY_RECORD_ID.get(slugOrId) ?? "", now);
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
