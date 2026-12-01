import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";
import { JOBS_DATA_LICENSE_URL } from "@/lib/jsonLd";
import type { PublicPageDescriptor } from "@/lib/publicPages";
export const DATA_LICENSE = {
  name: "Creative Commons Attribution 4.0",
  short: "CC BY 4.0",
  url: JOBS_DATA_LICENSE_URL,
} as const;
export function dataPublicPage(): PublicPageDescriptor {
  return {
    discovery: {
      llms: {
        label: "Buffalo Jobs Data",
        description:
          "Open data (CC BY 4.0), updated daily: today's jobs as CSV, every posting since August 10, 2026 with listed and removed dates, and the jobs API. Also how jobs and events are collected, checked and credited (#method), the weekly accuracy check, the corrections log and every published report (#reports).",
      },
      agents: {
        label: "Buffalo Jobs Data, publishing method and reports",
      },
    },
    path: "/data/jobs",
    lastModified: PUBLISHED_JOBS_SNAPSHOT.generatedAt,
    changeFrequency: "monthly",
    priority: 0.5,
  };
}
