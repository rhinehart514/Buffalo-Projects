import { eventPageDescriptors } from "./pageDescriptors";
import type { EventReadContext } from "./readContext";

import type { PublicPageDescriptor } from "@/lib/publicPages";

export function eventIndexPage(
  /** Dates the page in the sitemap; a list of links needs no date. */
  context?: EventReadContext,
): PublicPageDescriptor {
  return {
    path: "/events",
    lastModified: context?.snapshot.generatedAt,
    changeFrequency: "daily",
    priority: 0.8,
    discovery: {
      llms: {
        label: "Buffalo and Western New York events",
        description:
          "Independently organized events; organizers remain the authority.",
      },
      agents: { label: "Buffalo and Western New York events" },
    },
  };
}

export function eventPublicPages(
  context: EventReadContext,
): PublicPageDescriptor[] {
  return eventPageDescriptors(context);
}
