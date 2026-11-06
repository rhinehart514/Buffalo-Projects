import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";
import type { PublicPageDescriptor } from "@/lib/publicPages";

export function mapIndexPage(): PublicPageDescriptor {
  return {
    path: "/",
    lastModified: PUBLISHED_JOBS_SNAPSHOT.generatedAt,
    changeFrequency: "daily",
    priority: 1,
    discovery: {
      llms: { label: "Homepage", description: "The public Map." },
      agents: { label: "Homepage" },
    },
  };
}
