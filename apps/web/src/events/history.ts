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
 * past, and ledger ids whose date suffix is past (with the host and name the
 * ledger kept when the event ended, for entries folded since that was kept). Upcoming events are never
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
        host: record.host,
        name: record.name,
      });
    }
  }
  for (const [id, entry] of Object.entries(ledger)) {
    if (entries.has(id)) {
      continue;
    }
    const { date } = eventIdDate(id);
    if (date && date < today) {
      entries.set(
        id,
        entry.ended
          ? {
              id,
              date,
              sourceKey: sourceKey(entry.ended),
              host: entry.ended.host,
              name: entry.ended.name,
            }
          : { id, date },
      );
    }
  }
  return [...entries.values()].sort(
    (a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id),
  );
}
