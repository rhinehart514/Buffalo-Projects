import type { PublicPageDescriptor } from "@/lib/publicPages";

export const publicPage: PublicPageDescriptor = {
  discovery: {
    llms: {
      label: "Jobs and events publishing methodology",
      description: "How sources are collected, checked, and credited.",
    },
    agents: { label: "Jobs and events publishing methodology" },
  },
  path: "/methodology/jobs-and-events",
  lastModified: "2026-10-26",
  changeFrequency: "monthly",
  priority: 0.5,
};
