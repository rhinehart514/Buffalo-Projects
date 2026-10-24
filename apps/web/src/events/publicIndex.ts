import {
  assertValidPublishedEventsSnapshot,
  buildPublishedEventsSnapshot,
} from "./pipeline";
import type { PublishedEvent } from "./schema";

import {
  EVENTS_SOURCE_GENERATED_AT,
  EVENT_SOURCE_RECORDS,
} from "@/data/buffalo-events";
import { todayIso } from "@/time/buffaloDate";

/**
 * The records are fixed at build time, so the snapshot depends only on the
 * day. Building it resolves every identity; with a couple thousand events a
 * page or test that looks events up one by one must not rebuild it each time.
 */
let cached: {
  today: string;
  snapshot: ReturnType<typeof buildPublishedEventsSnapshot>;
} | null = null;

export function getEventsSnapshot(today = todayIso()) {
  if (cached?.today === today) {
    return cached.snapshot;
  }
  const snapshot = buildPublishedEventsSnapshot(EVENT_SOURCE_RECORDS, {
    generatedAt: EVENTS_SOURCE_GENERATED_AT,
    today,
  });
  assertValidPublishedEventsSnapshot(snapshot);
  cached = { today, snapshot };
  return snapshot;
}

export function getPublicEvents(today = todayIso()): PublishedEvent[] {
  return getEventsSnapshot(today).events;
}

export function getIndexableEvents(today = todayIso()): PublishedEvent[] {
  return getPublicEvents(today).filter((event) =>
    isIndexableEvent(event, today),
  );
}

let searchPages: { today: string; ids: ReadonlySet<string> } | null = null;

/**
 * Upcoming events that get their own place in search. Programs that repeat
 * under one title from one host (a library storytime at every branch, eight
 * nights of one show) keep a page each, but only the earliest occurrence is
 * indexed and listed in the sitemap: hundreds of near-identical pages read as
 * thin and draw crawl away from the rest of the site.
 */
export function isSearchIndexedEvent(
  event: PublishedEvent,
  today = todayIso(),
): boolean {
  if (searchPages?.today !== today) {
    const earliest = new Map<string, { id: string; date: string }>();
    for (const candidate of getPublicEvents(today)) {
      const date = eventUpcomingDate(candidate, today);
      if (!date) {
        continue;
      }
      const key = `${candidate.host.trim().toLowerCase()}|${candidate.name.trim().toLowerCase()}`;
      const current = earliest.get(key);
      if (
        !current ||
        date < current.date ||
        (date === current.date && candidate.id < current.id)
      ) {
        earliest.set(key, { id: candidate.id, date });
      }
    }
    searchPages = {
      today,
      ids: new Set([...earliest.values()].map((entry) => entry.id)),
    };
  }
  return searchPages.ids.has(event.id);
}

export function getSearchIndexedEvents(today = todayIso()): PublishedEvent[] {
  return getPublicEvents(today).filter((event) =>
    isSearchIndexedEvent(event, today),
  );
}

export function findPublicEvent(id: string): PublishedEvent | null {
  return getPublicEvents().find((event) => event.id === id) ?? null;
}

export function eventPath(event: PublishedEvent): string {
  return `/events/${event.id}`;
}

export function eventUpcomingDate(
  event: PublishedEvent,
  today = todayIso(),
): string | null {
  return (
    event.occurrenceDates.find(
      (date) =>
        date >= today ||
        (event.rangeEndDate !== null && event.rangeEndDate >= today),
    ) ?? null
  );
}

/** Stable series identity for source records that publish dated occurrences. */
export function eventSeriesKey(event: PublishedEvent): string {
  return event.seriesId;
}

export function isIndexableEvent(
  event: PublishedEvent,
  today = todayIso(),
): boolean {
  return eventUpcomingDate(event, today) !== null;
}
