import type { PublicPageDescriptor } from "@/lib/publicPages";

export const publicPage: PublicPageDescriptor = {
  discovery: {
    llms: {
      label: "Profiles beta",
      description:
        "The waitlist for Buffalo Projects profiles: a free profile for whatever you're making, used to get hired, enter competitions and find people to build with. Join with an email address. People are let in by hand, a few at a time, earlier sign-ups first.",
    },
  },
  path: "/beta",
  lastModified: "2026-11-17",
  changeFrequency: "monthly",
  priority: 0.6,
};
