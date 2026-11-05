import type { PublicPageDescriptor } from "@/lib/publicPages";

export const publicPage: PublicPageDescriptor = {
  discovery: {
    llms: {
      label: "Developer documentation",
      description:
        "Canonical docs for the free Jobs API, the Jobs, Events, and public MCP servers, Buffalo Jobs Data, and the Organization API, with data quality limits.",
    },
  },
  path: "/developers",
  lastModified: "2026-10-26",
  changeFrequency: "monthly",
  priority: 0.5,
};
