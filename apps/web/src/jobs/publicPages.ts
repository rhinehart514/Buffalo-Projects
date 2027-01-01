import { PUBLISHED_JOBS_SNAPSHOT } from "./publishedSnapshot";

import { jobFirstSeenAt } from "@/changes/firstSeenLedger";
import type { PublicPageDescriptor } from "@/lib/publicPages";

export function jobIndexPage(): PublicPageDescriptor {
  return {
    path: "/jobs",
    discovery: {
      llms: {
        label: "Buffalo and Western New York jobs",
        description:
          "Published job openings from credited employer sources, each with a detail page.",
      },
      agents: { label: "Buffalo and Western New York jobs" },
    },
    lastModified: ["2026-09-26", PUBLISHED_JOBS_SNAPSHOT.generatedAt]
      .sort()
      .at(-1)!,
    changeFrequency: "daily",
    priority: 0.8,
  };
}

/** Every apprenticeship taking applications here, now or next. */
export function apprenticeshipsPage(
  checkedAt: string | null = null,
): PublicPageDescriptor {
  return {
    path: "/jobs/apprenticeships",
    discovery: {
      llms: {
        label: "Apprenticeships in Buffalo and Western New York",
        description:
          "Which registered apprenticeships take applications now and which open next, how to apply, how many places and what the trade earns here, from New York State's notices. MCP: find_training, which also has local classes and paid training.",
      },
    },
    lastModified: checkedAt ?? undefined,
    changeFrequency: "daily",
    priority: 0.8,
  };
}

type JobIdentityRow = {
  id: string | null;
  sourceId: string;
  title: string | null;
};

/**
 * The newest first-seen time among a hub's openings: when it last gained one.
 * A lastmod that moves on every refresh teaches Google to ignore it.
 */
export function newestFirstSeen(jobs: readonly JobIdentityRow[]): string {
  return (
    jobs.reduce((newest, job) => {
      const seen = jobFirstSeenAt(job, PUBLISHED_JOBS_SNAPSHOT.generatedAt);
      return seen > newest ? seen : newest;
    }, "") || PUBLISHED_JOBS_SNAPSHOT.generatedAt
  );
}
