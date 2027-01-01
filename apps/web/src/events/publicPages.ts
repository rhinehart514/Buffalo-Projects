import { eventPageDescriptors } from "./pageDescriptors";
import type { EventReadContext } from "./readContext";
import { MIN_WEEKEND_PICKS, WEEKEND_PATH, weekendPicks } from "./weekendPicks";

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

/** Whether the weekend has enough on it for a search engine to list. */
export function hasWeekendPicks(context: EventReadContext): boolean {
  return weekendPicks(context.events, context.today).count >= MIN_WEEKEND_PICKS;
}

export function weekendPage(context?: EventReadContext): PublicPageDescriptor {
  return {
    path: WEEKEND_PATH,
    lastModified: context?.snapshot.generatedAt,
    changeFrequency: "daily",
    priority: 0.8,
    discovery: {
      llms: {
        label: "This weekend in Buffalo",
        description:
          "A short list picked by rule from everything posted for Friday to Sunday: one-off events first, one from each place a day. MCP: search_events has all of it.",
      },
      agents: { label: "This weekend in Buffalo" },
    },
  };
}

export function eventPublicPages(
  context: EventReadContext,
): PublicPageDescriptor[] {
  return eventPageDescriptors(context);
}
