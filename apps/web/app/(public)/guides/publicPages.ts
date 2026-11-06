export const GUIDE_PATHS = {
  learnAi: "/guides/learn-ai-buffalo",
  aiEvents: "/guides/ai-events-buffalo",
  buffaloJobs: "/guides/buffalo-jobs",
  wnyAi: "/guides/wny-ai-resources",
} as const;
const DISCOVERY = {
  "/guides/learn-ai-buffalo": {
    llms: {
      label: "Beginner AI learning guide",
      description: "Where to start learning AI in Buffalo.",
    },
    agents: {
      label: "Beginner AI learning guide",
    },
  },
  "/guides/ai-events-buffalo": {
    llms: {
      label: "Buffalo AI and technology events guide",
      description: "Recurring AI and technology events.",
    },
    agents: {
      label: "Buffalo AI and technology events guide",
    },
  },
  "/guides/buffalo-jobs": {
    llms: {
      label: "Buffalo and Western New York jobs guide",
      description: "How to search Buffalo-area jobs.",
    },
    agents: {
      label: "Buffalo and Western New York jobs guide",
    },
  },
  "/guides/wny-ai-resources": {
    llms: {
      label: "Western New York AI resources",
      description: "Regional AI programs and resources.",
    },
    agents: {
      label: "Western New York AI resources",
    },
  },
} as const;
import {
  guideModifiedAt,
  upcomingTechEvents,
} from "@/components/public/guides/guideDates";
import { AI_GUIDE_TEXT_REVIEWED_AT } from "@/components/public/guides/guideReviews";
import type { EventReadContext } from "@/events/readContext";
import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";
import type { PublicPageDescriptor } from "@/lib/publicPages";

export function guidePublicPages(
  context?: EventReadContext,
): PublicPageDescriptor[] {
  const checkedAt = upcomingTechEvents(
    undefined,
    context?.today,
    context?.events,
  ).checkedAt;
  return Object.values(GUIDE_PATHS).map((path) => ({
    path,
    discovery: DISCOVERY[path],
    lastModified:
      path === "/guides/buffalo-jobs"
        ? PUBLISHED_JOBS_SNAPSHOT.generatedAt
        : guideModifiedAt(AI_GUIDE_TEXT_REVIEWED_AT[path], checkedAt),
    changeFrequency: "monthly",
    priority: 0.7,
  }));
}
