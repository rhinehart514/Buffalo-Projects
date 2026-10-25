import { currentEventRecords } from "./liveRecords";
import {
  assertValidPublishedEventsSnapshot,
  buildPublishedEventsSnapshot,
} from "./pipeline";
import type { PublishedEvent } from "./schema";

import { todayIso } from "@/time/buffaloDate";

/**
 * The snapshot depends only on the day and the records version (bundled, or
 * a published store version adopted by syncLiveEvents). Building it resolves
 * every identity; with a couple thousand events a page or test that looks
 * events up one by one must not rebuild it each time.
 */
let cached: {
  today: string;
  version: string;
  snapshot: ReturnType<typeof buildPublishedEventsSnapshot>;
} | null = null;

export function getEventsSnapshot(today = todayIso()) {
  const source = currentEventRecords();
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

export function getPublicEvents(today = todayIso()): PublishedEvent[] {
  return getEventsSnapshot(today).events;
}

export function getIndexableEvents(today = todayIso()): PublishedEvent[] {
  return getPublicEvents(today).filter((event) =>
    isIndexableEvent(event, today),
  );
}

let searchPages: {
  today: string;
  version: string;
  ids: ReadonlySet<string>;
} | null = null;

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
  const version = currentEventRecords().version;
  if (searchPages?.today !== today || searchPages.version !== version) {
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
      version,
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
