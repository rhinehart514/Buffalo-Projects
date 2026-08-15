import type { MetadataRoute } from "next";

import { eventPath, INDEXABLE_EVENTS } from "@/events/publicIndex";
import {
  INDEXABLE_CITY_COLLECTIONS,
  INDEXABLE_EMPLOYER_COLLECTIONS,
  INDEXABLE_JOBS,
  INDEXABLE_SECTOR_COLLECTIONS,
  jobPath,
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
  "/about",
  "/methodology/jobs-and-events",
  "/reports/buffalo-jobs-august-2026",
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

  const jobs: MetadataRoute.Sitemap = INDEXABLE_JOBS.map((job) => ({
    url: `${baseUrl}${jobPath(job)}`,
    lastModified: job.checkedAt,
    changeFrequency: "weekly",
    priority: 0.65,
  }));
  const employerPages: MetadataRoute.Sitemap =
    INDEXABLE_EMPLOYER_COLLECTIONS.map((collection) => ({
      url: `${baseUrl}/jobs/employer/${collection.slug}`,
      changeFrequency: "daily",
      priority: 0.65,
    }));
  const locationPages: MetadataRoute.Sitemap = INDEXABLE_CITY_COLLECTIONS.map(
    (collection) => ({
      url: `${baseUrl}/jobs/location/${collection.slug}`,
      changeFrequency: "daily",
      priority: 0.6,
    }),
  );
  const sectorPages: MetadataRoute.Sitemap = INDEXABLE_SECTOR_COLLECTIONS.map(
    (collection) => ({
      url: `${baseUrl}/jobs/sector/${collection.slug}`,
      changeFrequency: "daily",
      priority: 0.65,
    }),
  );
  const events: MetadataRoute.Sitemap = INDEXABLE_EVENTS.map((event) => ({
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
