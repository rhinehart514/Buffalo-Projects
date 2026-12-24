import { searchSeriesKey } from "./identity";
import { BUNDLED_EVENT_RECORDS, type EventRecordsVersion } from "./liveRecords";
import { nextOccurrenceDate } from "./occurrence";
import {
  assertValidPublishedEventsSnapshot,
  buildPublishedEventsSnapshot,
} from "./pipeline";
import type { PublishedEvent } from "./schema";

import { todayIso } from "@/time/buffaloDate";

/**
 * The snapshot depends only on the day and the records version (bundled, or
 * a published store version, with what Organizations said). Building it resolves
 * every identity; with a couple thousand events a page or test that looks
 * events up one by one must not rebuild it each time.
 */
let cached: {
  today: string;
  version: string;
  snapshot: ReturnType<typeof buildPublishedEventsSnapshot>;
} | null = null;

export function getEventsSnapshot(today: string, source: EventRecordsVersion) {
  if (cached?.today === today && cached.version === source.version) {
    return cached.snapshot;
  }
  const snapshot = buildPublishedEventsSnapshot(source.records, {
    generatedAt: source.generatedAt,
    today,
  });
  assertValidPublishedEventsSnapshot(snapshot);
  cached = { today, version: source.version, snapshot };
  return snapshot;
}

/** The events and day a read of events works from; `readEventContext` loads them. */
export interface EventsRead {
  readonly today: string;
  readonly events: readonly PublishedEvent[];
}

/**
 * What a records version lists on a day. The site reads `readEventContext`;
 * the default only serves lib/outboundLinks.test.ts, which isn't typechecked
 * and still calls without a version.
 */
export const getPublicEvents: (
  source: EventRecordsVersion,
  today?: string,
) => readonly PublishedEvent[] = (
  source = BUNDLED_EVENT_RECORDS,
  today = todayIso(),
) => getEventsSnapshot(today, source).events;

export function getIndexableEvents({
  today,
  events,
}: EventsRead): PublishedEvent[] {
  return events.filter((event) => isIndexableEvent(event, today));
}

/**
 * Upcoming events that get their own place in search. Programs that repeat
 * under one title from one host (a library storytime at every branch, eight
 * nights of one show) keep a page each, but only the earliest occurrence is
 * indexed and listed in the sitemap: hundreds of near-identical pages read as
 * thin and draw crawl away from the rest of the site.
 */
export function searchIndexedEventIds(
  events: readonly PublishedEvent[],
  today: string,
): ReadonlySet<string> {
  const earliest = new Map<string, { id: string; date: string }>();
  for (const candidate of events) {
    const date = eventUpcomingDate(candidate, today);
    if (!date) {
      continue;
    }
    const key = searchSeriesKey(candidate);
    const current = earliest.get(key);
    if (
      !current ||
      date < current.date ||
      (date === current.date && candidate.id < current.id)
    ) {
      earliest.set(key, { id: candidate.id, date });
    }
  }
  return new Set([...earliest.values()].map((entry) => entry.id));
}

export function findPublicEvent(
  id: string,
  { events }: EventsRead,
): PublishedEvent | null {
  return events.find((event) => event.id === id) ?? null;
}

export function eventUpcomingDate(
  event: PublishedEvent,
  today = todayIso(),
): string | null {
  return nextOccurrenceDate(event.occurrenceDates, event.rangeEndDate, today);
}

export function isIndexableEvent(
  event: PublishedEvent,
  today = todayIso(),
): boolean {
  return eventUpcomingDate(event, today) !== null;
}
