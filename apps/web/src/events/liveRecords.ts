import {
  findClosedEvent,
  withOrganizationEvents,
  type ClosedEvent,
} from "./organizationRecord";

import type { FirstSeenEntries } from "@/changes/firstSeen";
import {
  EVENTS_SOURCE_GENERATED_AT,
  EVENT_SOURCE_RECORDS,
  type EventSourceRecord,
} from "@/data/buffalo-events";

/**
 * The event records this instance serves. They start as the copy bundled at
 * build time; with SNAPSHOT_SOURCE=storage, syncLiveEvents (server only)
 * swaps in the version the refresh published since, so a new event shows up
 * without a deploy. Kept apart from the store code so the public index stays
 * importable anywhere.
 */
export interface EventRecordsVersion {
  /** "bundled", or the snapshot store version the records came from. */
  readonly version: string;
  readonly generatedAt: string;
  readonly firstSeen?: FirstSeenEntries;
  readonly records: readonly EventSourceRecord[];
}

export const BUNDLED_EVENT_RECORDS: EventRecordsVersion = {
  version: "bundled",
  generatedAt: EVENTS_SOURCE_GENERATED_AT,
  records: EVENT_SOURCE_RECORDS,
};

let current: EventRecordsVersion = BUNDLED_EVENT_RECORDS;

export function currentEventRecords(): EventRecordsVersion {
  return withOrganizationEvents(current);
}

/** An event its Organization closed, so its page can say so instead of 404ing. */
export function findClosedEventRecord(id: string): ClosedEvent | null {
  return findClosedEvent(id, current);
}

/**
 * Serves `next` when it is newer than what this instance has. An older or
 * equal snapshot never replaces a newer one, so a stale cache entry can't
 * roll the site back. Returns whether the records changed.
 */
export function adoptEventRecords(next: EventRecordsVersion): boolean {
  if (
    next.version === current.version ||
    next.generatedAt <= current.generatedAt
  ) {
    return false;
  }
  current = next;
  return true;
}

export function resetEventRecordsForTests(): void {
  current = BUNDLED_EVENT_RECORDS;
}
