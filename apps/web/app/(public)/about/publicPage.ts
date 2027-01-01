import type { PublicPageDescriptor } from "@/lib/publicPages";

export const publicPage: PublicPageDescriptor = {
  discovery: {
    llms: {
      label: "About Buffalo Projects",
      description:
        "Who runs it, how to write to us, how jobs and events are collected and checked, and what we got wrong.",
    },
    agents: {
      label: "About Buffalo Projects, and how jobs and events are checked",
    },
  },
  path: "/about",
  lastModified: "2027-01-01",
  changeFrequency: "monthly",
  priority: 0.5,
};
