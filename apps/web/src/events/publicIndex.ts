import {
  assertValidPublishedEventsSnapshot,
  buildPublishedEventsSnapshot,
} from "./pipeline";
import type { PublishedEvent } from "./schema";

import {
  EVENTS_SOURCE_GENERATED_AT,
  EVENT_SOURCE_RECORDS,
} from "@/data/buffalo-events";

export const EVENTS_SNAPSHOT = buildPublishedEventsSnapshot(
  EVENT_SOURCE_RECORDS,
  {
    generatedAt: EVENTS_SOURCE_GENERATED_AT,
    today: new Date().toISOString().slice(0, 10),
  },
);
assertValidPublishedEventsSnapshot(EVENTS_SNAPSHOT);

export const PUBLIC_EVENTS = EVENTS_SNAPSHOT.events;

const EVENTS_BY_ID = new Map(PUBLIC_EVENTS.map((event) => [event.id, event]));

export function findPublicEvent(id: string): PublishedEvent | null {
  return EVENTS_BY_ID.get(id) ?? null;
}

export function eventPath(event: PublishedEvent): string {
  return `/events/${event.id}`;
}

export function eventUpcomingDate(
  event: PublishedEvent,
  today = new Date().toISOString().slice(0, 10),
): string | null {
  return event.occurrenceDates.find((date) => date >= today) ?? null;
}

/** Stable series identity for source records that publish dated occurrences. */
export function eventSeriesKey(event: PublishedEvent): string {
  return event.seriesId;
}

export function isIndexableEvent(event: PublishedEvent): boolean {
  return eventUpcomingDate(event) !== null;
}

export const INDEXABLE_EVENTS = PUBLIC_EVENTS.filter(isIndexableEvent);
