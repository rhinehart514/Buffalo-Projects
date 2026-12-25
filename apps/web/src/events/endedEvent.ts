import { recordLastDate } from "./history";
import { eventIdDate } from "./identity";
import type { EventSourceRecord } from "./schema";

import type { FirstSeenEntries } from "@/changes/firstSeen";
import { addDays } from "@/time/buffaloDate";

/**
 * An event that already happened, with the facts its source stated. The page
 * for it keeps answering after the date, so searches that still arrive land
 * on the event instead of a redirect.
 */
export interface EndedEvent {
  readonly id: string;
  readonly name: string;
  readonly host: string;
  /** The day the id names: the occurrence this page is about. */
  readonly date: string;
  /** The venue as the source wrote it; null when it was not kept. */
  readonly venue: string | null;
  /** The organizer's page for the event; null when it was not kept. */
  readonly sourceUrl: string | null;
  /** When Buffalo Projects saw it leave its source, from the ledger. */
  readonly leftAt: string | null;
}

export interface EndedEventContext {
  readonly today: string;
  /** Every kept source record, past ones included. */
  readonly records: readonly EventSourceRecord[];
  readonly ledger: FirstSeenEntries;
}

/**
 * The ended event behind an id, or null. A kept record whose last date is
 * past gives the full listing. Otherwise the ledger's `ended` entry gives the
 * host and name, and the venue and link when they were kept. An event its
 * source withdrew before its date, or an id never published, is null.
 */
export function findEndedEvent(
  id: string,
  { today, records, ledger }: EndedEventContext,
): EndedEvent | null {
  const idDate = eventIdDate(id).date;
  const record = records.find((candidate) => candidate.id === id);
  if (record) {
    const last = recordLastDate(record);
    const date = idDate ?? last;
    if (!last || last >= today || !date) {
      return null;
    }
    return {
      id,
      name: record.name,
      host: record.host,
      date,
      venue: record.venue.trim() || null,
      sourceUrl: record.sourceUrl,
      leftAt: ledger[id]?.removedAt ?? null,
    };
  }
  const entry = ledger[id];
  if (!entry?.ended || !idDate || idDate >= today) {
    return null;
  }
  return {
    id,
    name: entry.ended.name,
    host: entry.ended.host,
    date: idDate,
    venue: entry.ended.venue?.trim() || null,
    sourceUrl: entry.ended.sourceUrl ?? null,
    leftAt: entry.removedAt,
  };
}

/**
 * An ended page stays in search this many days after its date. Searches for
 * an event stop with it: pages for December 10 to 12 went from 178 Google
 * impressions on the 12th to 10 on the 14th. By December 25 the sitemap
 * offered 1,778 ended pages against 767 upcoming ones.
 */
const ENDED_SEARCH_DAYS = 3;

/** Whether search may still hold the page of an event that ended on `date`. */
export function endedEventInSearch(date: string, today: string): boolean {
  return date >= addDays(today, -ENDED_SEARCH_DAYS);
}

/**
 * Ended events worth listing in the sitemap: those whose page says more than
 * a name and a date (a venue or the organizer's link), and whose date is
 * days old. Older pages keep answering, noindex.
 */
export function listEndedEventsForSitemap(
  context: EndedEventContext,
): EndedEvent[] {
  const ids = new Set<string>([
    ...context.records.map((record) => record.id),
    ...Object.keys(context.ledger),
  ]);
  const found: EndedEvent[] = [];
  for (const id of ids) {
    const ended = findEndedEvent(id, context);
    if (
      ended &&
      endedEventInSearch(ended.date, context.today) &&
      (ended.venue !== null || ended.sourceUrl !== null)
    ) {
      found.push(ended);
    }
  }
  return found.sort(
    (a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id),
  );
}
