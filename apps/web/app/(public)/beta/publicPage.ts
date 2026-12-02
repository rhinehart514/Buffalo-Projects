import type { PublicPageDescriptor } from "@/lib/publicPages";

export const publicPage: PublicPageDescriptor = {
  discovery: {
    llms: {
      label: "Builders beta",
      description:
        "The one way in for builders: a free, private record of what you're making, where it stands and what you need, checked every night. Join with an email address. A code from one of our events lets you in right away; otherwise people are let in by hand, a few at a time, earlier sign-ups first.",
    },
  },
  path: "/beta",
  lastModified: "2026-12-02",
  changeFrequency: "monthly",
  priority: 0.6,
};
