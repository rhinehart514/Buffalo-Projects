import {
  EVENTS_SOURCE_GENERATED_AT,
  EVENT_SOURCE_RECORDS,
  type EventSourceRecord,
} from "./bundledEvents";

import type { FirstSeenEntries } from "@/changes/firstSeen";

/**
 * One version of the event records the feeds gave: the copy bundled at build
 * time or, with SNAPSHOT_SOURCE=storage, one the refresh published since.
 * Kept apart from the store code so the public index stays importable anywhere.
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

/**
 * The later of two versions. An older or equal snapshot never replaces a
 * newer one, so a stale cache entry can't roll the site back.
 */
export function newerEventRecords(
  served: EventRecordsVersion,
  next: EventRecordsVersion,
): EventRecordsVersion {
  return next.version !== served.version &&
    next.generatedAt > served.generatedAt
    ? next
    : served;
}
