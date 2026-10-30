import "server-only";

import type { PublishedJob } from "./schema";

import descriptionsJson from "@/data/job-descriptions.json";

// publishedDescriptions validates this file at build; only the text is read here.
let texts: ReadonlyMap<string, string> | null = null;

/** The posting's full text as the source sent it (markdown), or null. */
export function jobDescriptionText(
  job: Pick<PublishedJob, "id">,
): string | null {
  texts ??= new Map(
    descriptionsJson.descriptions.map(({ id, text }) => [id, text]),
  );
  return job.id ? (texts.get(job.id) ?? null) : null;
}

/**
 * Whether the source sent the posting's text. Google for Jobs needs it, and
 * without it the page is a list of facts, so the job page and the sitemap
 * both leave a posting without one out of search.
 */
export function hasJobDescription(job: Pick<PublishedJob, "id">): boolean {
  return jobDescriptionText(job) !== null;
}
