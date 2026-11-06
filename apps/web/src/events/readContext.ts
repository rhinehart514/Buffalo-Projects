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

export function eventContextFromSource(
  today: string,
  source: EventRecordsVersion,
) {
  const snapshot = getEventsSnapshot(today, source);
  const indexed = searchIndexedEventIds(snapshot.events, today);
  return {
    today,
    version: source.version,
    records: source.records,
    snapshot,
    events: snapshot.events,
    searchIndexedEvents: snapshot.events.filter((event) =>
      indexed.has(event.id),
    ),
    firstSeen: source.firstSeen ?? FIRST_SEEN_LEDGER.events,
  };
}
