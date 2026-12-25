import { ENDED_SITEMAP_DAYS, listEndedEventsForSitemap } from "./endedEvent";
import { collectPastEventEntries } from "./history";
import { indexableHolidayPages } from "./holidayPages";
import { indexableEventHubPages } from "./hubPages";
import { searchIndexedEventIds } from "./publicIndex";
import type { EventSourceRecord, PublishedEvent } from "./schema";
import { indexableEventListPages } from "./topicPages";

import type { FirstSeenEntries } from "@/changes/firstSeen";
import { eventPath } from "@/lib/pagePaths";
import type { PublicPageDescriptor } from "@/lib/publicPages";
import { addDays } from "@/time/buffaloDate";

export function eventPageDescriptors(context: {
  events: readonly PublishedEvent[];
  records: readonly EventSourceRecord[];
  today: string;
  firstSeen: FirstSeenEntries;
}): PublicPageDescriptor[] {
  const { events, records, today, firstSeen } = context;
  // A page changes when a listing is added, not on each daily source read.
  const firstSeenAt = (event: PublishedEvent) =>
    firstSeen[event.id]?.firstSeenAt ?? event.checkedAt;
  const past = collectPastEventEntries(today, records, firstSeen);
  const lists = indexableEventListPages(events, today);
  const hubs = indexableEventHubPages(events, today, past);
  const holidays = indexableHolidayPages(events, today);
  const indexed = searchIndexedEventIds(events, today);
  // Pages for events that already happened keep answering, so recent ones
  // stay offered. lastmod is when the event left its source, never today.
  const ended = listEndedEventsForSitemap(
    { today, records, ledger: firstSeen },
    addDays(today, -ENDED_SITEMAP_DAYS),
  ).map(
    (event): PublicPageDescriptor => ({
      path: eventPath(event.id),
      lastModified: event.leftAt ?? `${event.date}T12:00:00.000Z`,
      changeFrequency: "yearly",
      priority: 0.3,
    }),
  );
  return [
    ...[...lists, ...hubs, ...holidays].map(
      (page): PublicPageDescriptor => ({
        path: page.path,
        lastModified: page.events.map(firstSeenAt).sort().at(-1),
        changeFrequency: "daily",
        priority: 0.7,
      }),
    ),
    ...events
      .filter((event) => indexed.has(event.id))
      .map(
        (event): PublicPageDescriptor => ({
          path: eventPath(event.id),
          lastModified: firstSeenAt(event),
          changeFrequency: event.isRecurring ? "weekly" : "monthly",
          priority: event.startDate ? 0.65 : 0.55,
        }),
      ),
    ...ended,
  ];
}
