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


export function getEventsSnapshot(today = todayIso()) {
  const snapshot = buildPublishedEventsSnapshot(EVENT_SOURCE_RECORDS, {
    generatedAt: EVENTS_SOURCE_GENERATED_AT,
    today,
  });
  assertValidPublishedEventsSnapshot(snapshot);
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
