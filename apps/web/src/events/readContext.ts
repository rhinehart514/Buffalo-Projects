import "server-only";

import type { EventRecordsVersion } from "./liveRecords";
import { eventRecordsFrom, type ClosedEvent } from "./organizationRecord";
import { getEventsSnapshot } from "./publicIndex";
import { searchedEventIds } from "./series";
import { syncLiveEvents } from "./syncLiveEvents";

import { FIRST_SEEN_LEDGER } from "@/changes/firstSeenLedger";
import { ensureOrganizationRecord } from "@/organizationRecord/said";
import { todayIso } from "@/time/buffaloDate";

/**
 * The one way to get the events to read: the feeds' latest records with what
 * Organizations said applied. Load it once at the entry (a page, a route, a
 * tool) and pass it down: every read of events takes it, or what it holds.
 */
export async function readEventContext(today = todayIso()) {
  const [records, said] = await Promise.all([
    syncLiveEvents(),
    ensureOrganizationRecord(),
  ]);
  const { source, closed } = eventRecordsFrom(records, said);
  return eventContextFromSource(today, source, closed);
}

export type EventReadContext = ReturnType<typeof eventContextFromSource>;

type EventsSnapshot = ReturnType<typeof getEventsSnapshot>;

/** The snapshot is reused per version and day, so its indexed subset is too. */
const searchIndexedBySnapshot = new WeakMap<
  EventsSnapshot,
  { today: string; events: EventsSnapshot["events"] }
>();

function searchIndexedEvents(
  snapshot: EventsSnapshot,
  today: string,
): EventsSnapshot["events"] {
  const cached = searchIndexedBySnapshot.get(snapshot);
  if (cached?.today === today) {
    return cached.events;
  }
  const indexed = searchedEventIds(snapshot.events, today);
  const events = snapshot.events.filter((event) => indexed.has(event.id));
  searchIndexedBySnapshot.set(snapshot, { today, events });
  return events;
}

export function eventContextFromSource(
  today: string,
  source: EventRecordsVersion,
  closed: ReadonlyMap<string, ClosedEvent> = new Map(),
) {
  const snapshot = getEventsSnapshot(today, source);
  return {
    today,
    version: source.version,
    records: source.records,
    /** Events their Organization closed, by id: their pages say so instead of 404ing. */
    closed,
    snapshot,
    events: snapshot.events,
    searchIndexedEvents: searchIndexedEvents(snapshot, today),
    firstSeen: source.firstSeen ?? FIRST_SEEN_LEDGER.events,
  };
}
