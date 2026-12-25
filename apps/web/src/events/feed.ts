import { eventDayLabel, eventTimeLabel } from "./eventLabels";
import { eventUpcomingDate } from "./publicIndex";
import type { PublishedEvent } from "./schema";
import type { EventTopic } from "./topics";

import type { FeedItem, FeedMeta } from "@/lib/feeds";
import { eventPath } from "@/lib/pagePaths";
import { PUBLIC_SITE_URL } from "@/lib/siteOrigin";

export const EVENTS_FEED_PATH = "/events/feed";

/** The most items a feed lists: the next few weeks for any topic. */
const FEED_LIMIT = 200;

export function eventsFeedMeta(topic: EventTopic | null): FeedMeta {
  const what = topic ? topic.heading.toLowerCase() : "events";
  const query = topic ? `?topic=${topic.slug}` : "";
  return {
    title: topic
      ? `${topic.searchTitle} (Buffalo Projects)`
      : "Events in Buffalo & WNY (Buffalo Projects)",
    description: `Upcoming ${what} in Buffalo and Western New York, soonest first, each linked to its organizer's own page. Free from Buffalo Projects; credit it and the organizer when you pass one on.`,
    homePageUrl: `${PUBLIC_SITE_URL}${topic ? `/events/topic/${topic.slug}` : "/events"}`,
    feedPath: EVENTS_FEED_PATH,
    feedQuery: query,
  };
}

/** Upcoming events, each at its next date, soonest first. */
export function eventsFeedItems(
  events: readonly PublishedEvent[],
  today: string,
): FeedItem[] {
  return events
    .flatMap((event) => {
      const date = eventUpcomingDate(event, today);
      return date ? [{ event, date }] : [];
    })
    .sort(
      (a, b) =>
        a.date.localeCompare(b.date) ||
        a.event.name.localeCompare(b.event.name),
    )
    .slice(0, FEED_LIMIT)
    .map(({ event, date }) => {
      const day = eventDayLabel(date, today);
      const time = eventTimeLabel(event.dateOrCadence, date);
      const whenLine = time ? `${day}, ${time}` : day;
      const admission =
        event.admission === "free"
          ? "Free."
          : event.admission === "paid"
            ? "Paid."
            : null;
      return {
        id: `event:${event.id}:${date}`,
        url: `${PUBLIC_SITE_URL}${eventPath(event.id)}`,
        sourceUrl: event.sourceUrl,
        title: `${event.name}: ${whenLine}`,
        summary: `${whenLine} at ${event.venue}. Hosted by ${event.host}.`,
        text: [
          `${whenLine} at ${event.venue}.`,
          `Hosted by ${event.host}.`,
          ...(admission ? [admission] : []),
          ...(event.description ? [event.description] : []),
        ].join("\n"),
        dateModified: event.checkedAt,
        tags: ["Buffalo", "Western New York", "events"],
      };
    });
}
