import "server-only";

import { eventOccurrenceDates, eventDateRange } from "./eventTiming";
import { currentEventRecords } from "./liveRecords";
import type { EventSourceRecord, PublishedEvent } from "./schema";
import { eventIdDate, sourceKey, type PastEventEntry } from "./series";

import type { FirstSeenEntries } from "@/changes/firstSeen";
import { FIRST_SEEN_LEDGER } from "@/changes/firstSeenLedger";

/**
 * When Buffalo Projects first published an event page: its first-seen ledger
 * entry, else undefined. A sitemap lastmod from this date moves only when the
 * page is new, never on each refresh.
 */
export function eventFirstSeenAt(
  event: Pick<PublishedEvent, "id">,
  ledger: FirstSeenEntries = FIRST_SEEN_LEDGER.events,
): string | undefined {
  return ledger[event.id]?.firstSeenAt;
}

/** The last date a raw record names, or null when it names none. */
export function recordLastDate(record: EventSourceRecord): string | null {
  const range = eventDateRange(record.dateOrCadence);
  if (range) {
    return range.endDate;
  }
  return eventOccurrenceDates(record.dateOrCadence).at(-1) ?? record.startDate;
}

/**
 * Every event known to have already happened: kept records whose dates are
 * past, and ledger ids whose date suffix is past. Upcoming events are never
 * included, so a series counts each date once.
 */
export function pastEventEntries(
  today: string,
  records: readonly EventSourceRecord[] = currentEventRecords().records,
  ledger: FirstSeenEntries = FIRST_SEEN_LEDGER.events,
): PastEventEntry[] {
  const entries = new Map<string, PastEventEntry>();
  for (const record of records) {
    const date = recordLastDate(record);
    if (date && date < today) {
      entries.set(record.id, {
        id: record.id,
        date,
        sourceKey: sourceKey(record),
      });
    }
  }
  for (const id of Object.keys(ledger)) {
    if (entries.has(id)) {
      continue;
    }
    const { date } = eventIdDate(id);
    if (date && date < today) {
      entries.set(id, { id, date });
    }
  }
  return [...entries.values()].sort(
    (a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id),
  );
}
