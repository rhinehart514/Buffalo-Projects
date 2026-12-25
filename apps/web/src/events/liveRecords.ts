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

type VersionStamp = Pick<EventRecordsVersion, "version" | "generatedAt">;

/**
 * Whether `next` would replace `served`. An older or equal snapshot never
 * does, so a stale cache entry can't roll the site back.
 */
export function isNewerVersion(
  served: VersionStamp,
  next: VersionStamp,
): boolean {
  return (
    next.version !== served.version && next.generatedAt > served.generatedAt
  );
}

/** The later of two versions. */
export function newerEventRecords(
  served: EventRecordsVersion,
  next: EventRecordsVersion,
): EventRecordsVersion {
  return isNewerVersion(served, next) ? next : served;
}
