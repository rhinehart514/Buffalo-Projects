import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";
import type { PublicPageDescriptor } from "@/lib/publicPages";
import { MAP_PATH } from "@/search/view";

/** The home: "Build it in Buffalo." (12/21). */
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
          "Build it in Buffalo: start a project and add the jobs, events and funding open in Buffalo and WNY.",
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
