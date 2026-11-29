import "server-only";

import { currentEventRecords, type EventRecordsVersion } from "./liveRecords";
import { getEventsSnapshot, searchIndexedEventIds } from "./publicIndex";
import { syncLiveEvents } from "./syncLiveEvents";

import { FIRST_SEEN_LEDGER } from "@/changes/firstSeenLedger";
import { todayIso } from "@/time/buffaloDate";

/** A read captures one version; callers never synchronize mutable indexes themselves. */
export async function readEventContext(today = todayIso()) {
  await syncLiveEvents();
  return eventContextFromSource(today, currentEventRecords());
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
  const indexed = searchIndexedEventIds(snapshot.events, today);
  const events = snapshot.events.filter((event) => indexed.has(event.id));
  searchIndexedBySnapshot.set(snapshot, { today, events });
  return events;
}

export function eventContextFromSource(
  today: string,
  source: EventRecordsVersion,
) {
  const snapshot = getEventsSnapshot(today, source);
  return {
    today,
    version: source.version,
    records: source.records,
    snapshot,
    events: snapshot.events,
    searchIndexedEvents: searchIndexedEvents(snapshot, today),
    firstSeen: source.firstSeen ?? FIRST_SEEN_LEDGER.events,
  };
}
