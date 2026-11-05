import { eventIdDate, sourceKey } from "./identity";
import { eventOccurrence } from "./occurrence";
import type { EventSourceRecord } from "./schema";
import type { PastEventEntry } from "./series";

import type { FirstSeenEntries } from "@/changes/firstSeen";

/** The last date a raw record names, or null when it names none. */
export function recordLastDate(record: EventSourceRecord): string | null {
  const occurrence = eventOccurrence(record);
  return occurrence.rangeEndDate ?? occurrence.dates.at(-1) ?? record.startDate;
}

/**
 * Every event known to have already happened: kept records whose dates are
 * past, and ledger ids whose date suffix is past. Upcoming events are never
 * included, so a series counts each date once.
 */
export function collectPastEventEntries(
  today: string,
  records: readonly EventSourceRecord[],
  ledger: FirstSeenEntries,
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
