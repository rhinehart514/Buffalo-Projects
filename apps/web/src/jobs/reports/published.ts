import type { ReportedJob } from "./http";

import { employerName, findKnownJob } from "@/jobs/publicIndex";

/**
 * The employer and source a report is filed against, read from the published
 * snapshot by the job's public slug. A browser never supplies them.
 */
export function findReportedJob(
  slug: string,
  now: Date | string = new Date(),
): ReportedJob | null {
  const job = findKnownJob(slug, now);
  return job
    ? {
        recordId: job.id,
        employer: employerName(job),
        sourceId: job.sourceId,
        sourceOrganization: job.source.organization,
      }
    : null;
}
