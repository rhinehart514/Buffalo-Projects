import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";
import type { NormalizedJobPosting } from "@/jobs/types";

export interface JobSupplyReadMetadata {
  readonly readAt: string;
  readonly cacheReadStatus: "not-applicable";
  readonly cacheError: null;
  readonly cacheDocumentsRead: 0;
  readonly healthySourceCount: number;
  readonly quarantinedSourceCount: 0;
  readonly failedSourceCount: number;
  readonly staleSourceCount: 0;
  readonly seedPostingCount: 0;
  readonly cachedPostingCount: 0;
}

export interface PublishedJobSupply {
  readonly postings: readonly NormalizedJobPosting[];
  readonly metadata: JobSupplyReadMetadata;
}

/**
 * Read the canonical checked-in publication snapshot used by the public Jobs
 * API. This adapter deliberately does not revive the retired Firestore cache.
 */
export function readPublishedJobSupply(
  _options: { readonly now?: Date } = {},
): Promise<PublishedJobSupply> {
  return Promise.resolve({
    postings: PUBLISHED_JOBS_SNAPSHOT.jobs,
    metadata: {
      readAt: PUBLISHED_JOBS_SNAPSHOT.generatedAt,
      cacheReadStatus: "not-applicable",
      cacheError: null,
      cacheDocumentsRead: 0,
      healthySourceCount: PUBLISHED_JOBS_SNAPSHOT.coverage.healthySourceCount,
      quarantinedSourceCount: 0,
      failedSourceCount: PUBLISHED_JOBS_SNAPSHOT.coverage.failedSourceCount,
      staleSourceCount: 0,
      seedPostingCount: 0,
      cachedPostingCount: 0,
    },
  });
}
