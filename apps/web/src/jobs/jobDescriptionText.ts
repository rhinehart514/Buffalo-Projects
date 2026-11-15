import "server-only";

import { PUBLISHED_JOB_DESCRIPTIONS } from "./descriptionStore";
import type { PublishedJob } from "./schema";

/**
 * The posting's full text as the source sent it (markdown), or null. An
 * opening an Organization posted itself carries its own description.
 */
export function jobDescriptionText(
  job: Pick<PublishedJob, "id"> &
    Partial<Pick<PublishedJob, "description" | "organizationRecord">>,
): string | null {
  if (job.organizationRecord?.posted && job.description) {
    return job.description;
  }
  return job.id ? (PUBLISHED_JOB_DESCRIPTIONS.get(job.id) ?? null) : null;
}

/**
 * Whether the source sent the posting's text. Google for Jobs needs it, and
 * without it the page is a list of facts, so the job page and the sitemap
 * both leave a posting without one out of search.
 */
export function hasJobDescription(
  job: Pick<PublishedJob, "id"> &
    Partial<Pick<PublishedJob, "description" | "organizationRecord">>,
): boolean {
  return jobDescriptionText(job) !== null;
}
