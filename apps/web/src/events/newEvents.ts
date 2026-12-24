import { isForBuilders } from "./builderEvents";
import type { PublishedEvent } from "./schema";
import {
  type EventSeriesGroup,
  listEventSeries,
  MIN_SERIES_OCCURRENCES,
  type PastEventEntry,
  pastBySeries,
  seriesPath,
} from "./series";
import { eventVenueLabel } from "./venues";

import type { FirstSeenEntries } from "@/changes/firstSeen";
import { eventPath } from "@/lib/pagePaths";
import { dayNumber, formatBuffaloDate } from "@/time/buffaloDate";
import { DAY_MS } from "@/time/duration";

const NEW_WINDOW_MS = 7 * DAY_MS;

/** One event, or one series, first listed in the last week. */
export interface NewEvent {
  readonly key: string;
  readonly name: string;
  /** The series' page when it has one, else the event's own. */
  readonly path: string;
  readonly host: string;
  /** The venue every date shares, "3 places", or null when none is stated. */
  readonly place: string | null;
  /** "Tue, Jan 5", "Weekly, next Jan 1" or "5 dates, next Jan 1". */
  readonly when: string;
  readonly next: string;
  readonly forBuilders: boolean;
}

/** "Jan 1" */
const shortDate = (date: string) =>
  formatBuffaloDate(date, { month: "short", year: undefined });

/** How often a series comes round, read from its dates alone. */
export function cadence(dates: readonly string[]): string {
  const gaps = new Set(
    dates.slice(1).map((date, i) => dayNumber(date) - dayNumber(dates[i]!)),
  );
  const [gap] = gaps;
  // Two dates a week apart are two dates, not a weekly night.
  const steady = gaps.size === 1 && dates.length > 2;
  return steady && gap === 7
    ? "Weekly"
    : steady && gap === 14
      ? "Every two weeks"
      : `${dates.length} dates`;
}

function rowOf(series: EventSeriesGroup): NewEvent {
  const [first] = series.upcoming;
  const event = first!.event;
  const dates = [...new Set(series.upcoming.map(({ date }) => date))];
  const venues = new Set(
    series.members.flatMap(
      (member) => eventVenueLabel(member.venue, member.name) ?? [],
    ),
  );
  return {
    key: series.key,
    name: series.name,
    path:
      series.upcoming.length >= MIN_SERIES_OCCURRENCES
        ? seriesPath(series.slug)
        : eventPath(event.id),
    host: series.host,
    place: venues.size > 1 ? `${venues.size} places` : ([...venues][0] ?? null),
    when:
      dates.length > 1
        ? `${cadence(dates)}, next ${shortDate(dates[0]!)}`
        : formatBuffaloDate(dates[0]!, {
            weekday: "short",
            month: "short",
            year: undefined,
          }),
    next: dates[0]!,
    forBuilders: isForBuilders(event),
  };
}

/**
 * What was first listed in the week before the latest refresh, soonest
 * first. A series is one row, and only when all of it is new: another date of
 * a night we already list isn't news. "First listed" is when a refresh first
 * held it, not when its organizer announced it.
 */
export function newEvents({
  events,
  today,
  past,
  firstSeen,
  asOf,
}: {
  events: readonly PublishedEvent[];
  today: string;
  past: readonly PastEventEntry[];
  firstSeen: FirstSeenEntries;
  /** The latest refresh. */
  asOf: string;
}): NewEvent[] {
  const since = Date.parse(asOf) - NEW_WINDOW_MS;
  const all = listEventSeries(events, today);
  const before = pastBySeries(all, past);
  const isNew = (id: string) => {
    const entry = firstSeen[id];
    return entry !== undefined && Date.parse(entry.firstSeenAt) >= since;
  };
  return all
    .filter(
      (series) =>
        series.members.every((member) => isNew(member.id)) &&
        (before.get(series.key) ?? []).every((entry) => isNew(entry.id)),
    )
    .map(rowOf)
    .sort(
      (a, b) => a.next.localeCompare(b.next) || a.name.localeCompare(b.name),
    );
}
