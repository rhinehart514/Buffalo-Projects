import { nextOccurrenceDate } from "./occurrence";
import type { PublishedEvent } from "./schema";

import { addDays, weekStart } from "@/time/buffaloDate";

/** Lists of events, each at one of its dates. */

export interface DatedEvent {
  readonly event: PublishedEvent;
  /** The occurrence this row lists. */
  readonly date: string;
}

export function byDateThenName(a: DatedEvent, b: DatedEvent): number {
  return (
    a.date.localeCompare(b.date) ||
    a.event.name.localeCompare(b.event.name) ||
    a.event.id.localeCompare(b.event.id)
  );
}

/**
 * Upcoming events, one row each at its next date, soonest first. A run
 * already under way sits under today, never a day that has passed.
 */
export function upcomingEvents(
  events: readonly PublishedEvent[],
  today: string,
): DatedEvent[] {
  return events
    .flatMap((event) => {
      const date = nextOccurrenceDate(
        event.occurrenceDates,
        event.rangeEndDate,
        today,
      );
      return date ? [{ event, date: date < today ? today : date }] : [];
    })
    .sort(byDateThenName);
}

export type WeekBucket = "this-week" | "next-week" | "later";

const WEEK_BUCKET_LABELS: Record<WeekBucket, string> = {
  "this-week": "This week",
  "next-week": "Next week",
  later: "Later",
};

/** Which Monday-to-Sunday week a date falls in, counted from today's. */
export function weekBucket(date: string, today: string): WeekBucket {
  const sunday = addDays(weekStart(today), 6);
  if (date <= sunday) {
    return "this-week";
  }
  return date <= addDays(sunday, 7) ? "next-week" : "later";
}

export function groupByWeek(
  rows: readonly DatedEvent[],
  today: string,
): { bucket: WeekBucket; label: string; rows: DatedEvent[] }[] {
  const buckets: WeekBucket[] = ["this-week", "next-week", "later"];
  return buckets
    .map((bucket) => ({
      bucket,
      label: WEEK_BUCKET_LABELS[bucket],
      rows: rows.filter((row) => weekBucket(row.date, today) === bucket),
    }))
    .filter((group) => group.rows.length > 0);
}

export interface EventHost {
  readonly organizationId: string;
  readonly name: string;
  readonly eventCount: number;
}

/** Who hosts the listed events, most listings first. */
export function hostsOf(rows: readonly DatedEvent[]): EventHost[] {
  const hosts = new Map<string, { name: string; eventCount: number }>();
  for (const { event } of rows) {
    const current = hosts.get(event.organization.id);
    if (current) {
      current.eventCount += 1;
    } else {
      hosts.set(event.organization.id, {
        name: event.organization.name,
        eventCount: 1,
      });
    }
  }
  return [...hosts.entries()]
    .map(([organizationId, host]) => ({ organizationId, ...host }))
    .sort(
      (a, b) => b.eventCount - a.eventCount || a.name.localeCompare(b.name),
    );
}

/** A list page worth indexing and the events on it, which date it. */
export interface IndexableListPage {
  readonly path: string;
  readonly events: readonly PublishedEvent[];
}
