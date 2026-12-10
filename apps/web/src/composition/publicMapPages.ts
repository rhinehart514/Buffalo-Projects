import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";
import type { PublicPageDescriptor } from "@/lib/publicPages";
import { MAP_PATH } from "@/map/view";

/** The home: "Buffalo, this week" (12/10). */
export function mapIndexPage(): PublicPageDescriptor {
  return {
    path: "/",
    lastModified: PUBLISHED_JOBS_SNAPSHOT.generatedAt,
    changeFrequency: "daily",
    priority: 1,
    discovery: {
      llms: {
        label: "Homepage",
        description:
          "Buffalo, this week: new jobs, this week's events and programs closing soon in Buffalo and WNY.",
      },
      agents: { label: "Homepage" },
    },
  };
}

/** The map of jobs, events and organizations, at /map since 12/10. */
export function mapPage(): PublicPageDescriptor {
  return {
    path: MAP_PATH,
    lastModified: PUBLISHED_JOBS_SNAPSHOT.generatedAt,
    changeFrequency: "daily",
    priority: 0.8,
  };
}
