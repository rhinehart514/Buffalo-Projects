import "server-only";

import { PUBLISHED_JOB_DESCRIPTIONS } from "./descriptionStore";
import type { PublishedJob } from "./schema";

/** The posting's full text as the source sent it (markdown), or null. */
export function jobDescriptionText(
  job: Pick<PublishedJob, "id">,
): string | null {
  return job.id ? (PUBLISHED_JOB_DESCRIPTIONS.get(job.id) ?? null) : null;
}

/**
 * Whether the source sent the posting's text. Google for Jobs needs it, and
 * without it the page is a list of facts, so the job page and the sitemap
 * both leave a posting without one out of search.
 */
export function hasJobDescription(job: Pick<PublishedJob, "id">): boolean {
  return jobDescriptionText(job) !== null;
}
