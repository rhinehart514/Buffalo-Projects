import type { MetadataRoute } from "next";

import { eventPath, PUBLIC_EVENTS } from "@/events/publicIndex";
import {
  CITY_COLLECTIONS,
  EMPLOYER_COLLECTIONS,
  jobPath,
  PUBLIC_JOBS,
  SECTOR_COLLECTIONS,
} from "@/jobs/publicIndex";
import { getSiteUrl } from "@/utils/env";

const STATIC_ROUTES = [
  "/",
  "/events",
  "/jobs",
  "/guides/learn-ai-buffalo",
  "/guides/ai-events-buffalo",
  "/guides/buffalo-jobs",
  "/guides/wny-ai-resources",
  "/legal/terms",
  "/legal/privacy",
] as const;

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = getSiteUrl();

  const staticRoutes: MetadataRoute.Sitemap = STATIC_ROUTES.map((path) => ({
    url: `${baseUrl}${path}`,
    changeFrequency:
      path === "/" || path === "/events" || path === "/jobs"
        ? "daily"
        : "monthly",
    priority:
      path === "/"
        ? 1
        : path === "/events" || path === "/jobs"
          ? 0.8
          : path.startsWith("/guides/")
            ? 0.7
            : 0.5,
  }));

  const jobs: MetadataRoute.Sitemap = PUBLIC_JOBS.map((job) => ({
    url: `${baseUrl}${jobPath(job)}`,
    lastModified: job.checkedAt,
    changeFrequency: "weekly",
    priority: 0.65,
  }));
  const employerPages: MetadataRoute.Sitemap = EMPLOYER_COLLECTIONS.map(
    (collection) => ({
      url: `${baseUrl}/jobs/employer/${collection.slug}`,
      changeFrequency: "daily",
      priority: 0.65,
    }),
  );
  const locationPages: MetadataRoute.Sitemap = CITY_COLLECTIONS.map(
    (collection) => ({
      url: `${baseUrl}/jobs/location/${collection.slug}`,
      changeFrequency: "daily",
      priority: 0.6,
    }),
  );
  const sectorPages: MetadataRoute.Sitemap = SECTOR_COLLECTIONS.map(
    (collection) => ({
      url: `${baseUrl}/jobs/sector/${collection.slug}`,
      changeFrequency: "daily",
      priority: 0.65,
    }),
  );
  const events: MetadataRoute.Sitemap = PUBLIC_EVENTS.map((event) => ({
    url: `${baseUrl}${eventPath(event)}`,
    lastModified: event.startDate ?? undefined,
    changeFrequency: event.isRecurring ? "weekly" : "monthly",
    priority: event.startDate ? 0.65 : 0.55,
  }));

  return [
    ...staticRoutes,
    ...employerPages,
    ...locationPages,
    ...sectorPages,
    ...jobs,
    ...events,
  ];
}
