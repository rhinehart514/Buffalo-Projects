import type { PublicPageDescriptor } from "@/lib/publicPages";

export const publicPage: PublicPageDescriptor = {
  discovery: {
    llms: { label: "About Buffalo Projects", description: "Project history." },
    agents: { label: "About Buffalo Projects and project history" },
  },
  path: "/about",
  lastModified: "2026-10-29",
  changeFrequency: "monthly",
  priority: 0.5,
};
