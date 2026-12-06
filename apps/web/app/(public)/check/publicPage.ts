import type { PublicPageDescriptor } from "@/lib/publicPages";

export const publicPage: PublicPageDescriptor = {
  discovery: {
    llms: {
      label: "Check a project",
      description:
        "Check any project by its address with no account: a site, a shop page or a public GitHub repository. Shows its Stage (Idea, Building, Live, Used, Paid) from what the address shows right now, and each fact with the page it came from. Agents call check_project_address on the public MCP.",
    },
  },
  path: "/check",
  lastModified: "2026-12-06",
  changeFrequency: "monthly",
  priority: 0.6,
};
