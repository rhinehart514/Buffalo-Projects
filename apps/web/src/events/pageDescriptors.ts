import { collectPastEventEntries } from "./history";
import { indexableHolidayPages } from "./holidayPages";
import { indexableEventHubPages } from "./hubPages";
import { eventPath, searchIndexedEventIds } from "./publicIndex";
import type { EventSourceRecord, PublishedEvent } from "./schema";
import { indexableEventListPages } from "./topicPages";

import type { FirstSeenEntries } from "@/changes/firstSeen";
import type { PublicPageDescriptor } from "@/lib/publicPages";

export function eventPageDescriptors(context: {
  events: readonly PublishedEvent[];
  records: readonly EventSourceRecord[];
  today: string;
  firstSeen: FirstSeenEntries;
}): PublicPageDescriptor[] {
  const { events, records, today, firstSeen } = context;
  const firstSeenAt = (event: { id: string }) =>
    firstSeen[event.id]?.firstSeenAt;
  const past = collectPastEventEntries(today, records, firstSeen);
  const lists = indexableEventListPages(events, today);
  const hubs = indexableEventHubPages(events, today, past, firstSeenAt);
  const holidays = indexableHolidayPages(events, today, firstSeenAt);
  const indexed = searchIndexedEventIds(events, today);
  return [
    ...[...lists, ...hubs, ...holidays].map(
      (page): PublicPageDescriptor => ({
        path: page.path,
        lastModified: page.lastModified,
        changeFrequency: "daily",
        priority: 0.7,
      }),
    ),
    ...events
      .filter((event) => indexed.has(event.id))
      .map(
        (event): PublicPageDescriptor => ({
          path: eventPath(event),
          lastModified: firstSeenAt(event) ?? event.checkedAt,
          changeFrequency: event.isRecurring ? "weekly" : "monthly",
          priority: event.startDate ? 0.65 : 0.55,
        }),
      ),
  ];
}
