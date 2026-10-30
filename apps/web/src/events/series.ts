import { eventUpcomingDate } from "./publicIndex";
import type { PublishedEvent } from "./schema";

import { slugify } from "@/jobs/jobSlugs";

/**
 * Recurring programs: every published event one host lists under one name
 * (a weekly coffee club, a library LEGO Club at nine branches, eight nights
 * of one show). Each dated occurrence keeps its own page; the series gets one
 * lasting page so its ranking survives the dates.
 *
 * Grouping matches `isSearchIndexedEvent` (host and name), with the host read
 * through its resolved organization so "Buffalo & Erie County Public Library"
 * and "Buffalo and Erie County Public Library" are one host.
 */

/** A series page exists once the program has this many dates in total. */
export const MIN_SERIES_OCCURRENCES = 2;
/** Indexed with at least this many upcoming dates… */
export const MIN_INDEXABLE_SERIES_UPCOMING = 2;
/** …or this many dates counting the ones already past. */
export const MIN_INDEXABLE_SERIES_TOTAL = 3;

export interface SeriesOccurrence {
  readonly event: PublishedEvent;
  /** One upcoming date of the event. */
  readonly date: string;
}

export interface EventSeriesGroup {
  readonly key: string;
  readonly slug: string;
  readonly name: string;
  readonly host: string;
  readonly organizationId: string;
  /** Published events in the series, earliest upcoming first. */
  readonly members: readonly PublishedEvent[];
  /** Every upcoming date across the members, ascending. */
  readonly upcoming: readonly SeriesOccurrence[];
  /** Event ids with their date suffix removed: "lego-club". */
  readonly idBases: ReadonlySet<string>;
  /** Lowercased host and name as sources wrote them, for raw records. */
  readonly sourceKeys: ReadonlySet<string>;
}

/** A dated event that already happened, from the ledger or the records. */
export interface PastEventEntry {
  readonly id: string;
  readonly date: string;
  /** `sourceKey` of the record when it is still in the records. */
  readonly sourceKey?: string | undefined;
}

function normalizedName(name: string): string {
  return name
    .normalize("NFKC")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

/** Host and name as a source wrote them, the `isSearchIndexedEvent` key. */
export function sourceKey(event: { host: string; name: string }): string {
  return `${event.host.trim().toLowerCase()}|${normalizedName(event.name)}`;
}

export function seriesKey(event: PublishedEvent): string {
  return `${event.organization.id}|${normalizedName(event.name)}`;
}

const VALID_DAY = (year: string, month: string, day: string) =>
  Number(month) >= 1 &&
  Number(month) <= 12 &&
  Number(day) >= 1 &&
  Number(day) <= 31 &&
  Number(year) >= 2000;

/**
 * Splits a feed event id into its readable base and the date it names.
 * Feed ids end in the date: "lego-club-2026-10-27", "bocc-20261027",
 * "six-2027-06-13-18-30", "lucy-darling-2026-11-14-3659b495". A year-only
 * suffix ("pitch10-2026") names no day.
 */
export function eventIdDate(id: string): {
  base: string;
  date: string | null;
} {
  const day = /^(.+?)-(\d{4})-(\d{2})-(\d{2})(?:-[a-z0-9-]+)?$/.exec(id);
  if (day && VALID_DAY(day[2]!, day[3]!, day[4]!)) {
    return { base: day[1]!, date: `${day[2]}-${day[3]}-${day[4]}` };
  }
  const compact = /^(.+)-(\d{4})(\d{2})(\d{2})$/.exec(id);
  if (compact && VALID_DAY(compact[2]!, compact[3]!, compact[4]!)) {
    return {
      base: compact[1]!,
      date: `${compact[2]}-${compact[3]}-${compact[4]}`,
    };
  }
  const year = /^(.+)-(20\d{2})$/.exec(id);
  if (year) {
    return { base: year[1]!, date: null };
  }
  return { base: id, date: null };
}

export function seriesPath(slug: string): string {
  return `/events/series/${encodeURIComponent(slug)}`;
}

function upcomingDates(event: PublishedEvent, today: string): string[] {
  const first = eventUpcomingDate(event, today);
  if (!first) {
    return [];
  }
  // A continuous multi-day event is one occurrence, however long it runs.
  return event.occurrenceDates.filter((date) => date >= first);
}

function mostCommon(values: readonly string[]): string {
  const counts = new Map<string, number>();
  for (const value of values) {
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return [...counts.entries()].sort(
    (a, b) => b[1] - a[1] || a[0].localeCompare(b[0]),
  )[0]![0];
}

const cache = new WeakMap<
  readonly PublishedEvent[],
  { today: string; series: EventSeriesGroup[] }
>();

/**
 * Every program with at least one upcoming date, each with a stable slug.
 * The slug is the program's name; when two hosts use the same name, both
 * slugs add the host so neither page claims the other's program.
 */
export function listEventSeries(
  events: readonly PublishedEvent[],
  today: string,
): EventSeriesGroup[] {
  const cached = cache.get(events);
  if (cached?.today === today) {
    return cached.series;
  }
  const groups = new Map<string, PublishedEvent[]>();
  for (const event of events) {
    if (!eventUpcomingDate(event, today)) {
      continue;
    }
    const key = seriesKey(event);
    const members = groups.get(key);
    if (members) {
      members.push(event);
    } else {
      groups.set(key, [event]);
    }
  }
  const drafts = [...groups.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, members]) => {
      const upcoming = members
        .flatMap((event) =>
          upcomingDates(event, today).map((date) => ({ event, date })),
        )
        .sort(
          (a, b) =>
            a.date.localeCompare(b.date) ||
            a.event.id.localeCompare(b.event.id),
        );
      const ordered = [
        ...new Map(upcoming.map(({ event }) => [event.id, event])).values(),
      ];
      const name = mostCommon(members.map((event) => event.name.trim()));
      const host = members[0]!.organization.name;
      return {
        key,
        name,
        host,
        organizationId: members[0]!.organization.id,
        members: ordered,
        upcoming,
        idBases: new Set(members.map((event) => eventIdDate(event.id).base)),
        sourceKeys: new Set(members.map(sourceKey)),
        nameSlug: slugify(name) || "series",
      };
    });
  const byNameSlug = new Map<string, number>();
  for (const draft of drafts) {
    byNameSlug.set(draft.nameSlug, (byNameSlug.get(draft.nameSlug) ?? 0) + 1);
  }
  const taken = new Set<string>();
  const series = drafts.map(({ nameSlug, ...draft }) => {
    let slug =
      byNameSlug.get(nameSlug)! > 1
        ? slugify(`${draft.name} ${draft.host}`) || nameSlug
        : nameSlug;
    for (let n = 2; taken.has(slug); n += 1) {
      slug = `${slugify(`${draft.name} ${draft.host}`)}-${n}`;
    }
    taken.add(slug);
    return { ...draft, slug };
  });
  cache.set(events, { today, series });
  return series;
}

/**
 * Past dates of a series: records still kept (hand-curated rows stay after
 * they happen) match by host and name; ledger ids match by their readable
 * base, but only when that base belongs to one series alone.
 */
export function pastOccurrences(
  series: EventSeriesGroup,
  all: readonly EventSeriesGroup[],
  past: readonly PastEventEntry[],
): PastEventEntry[] {
  const shared = new Set<string>();
  for (const other of all) {
    if (other.key === series.key) {
      continue;
    }
    for (const base of other.idBases) {
      if (series.idBases.has(base)) {
        shared.add(base);
      }
    }
  }
  const seen = new Set<string>();
  return past.filter((entry) => {
    if (seen.has(entry.id)) {
      return false;
    }
    const base = eventIdDate(entry.id).base;
    const matches = entry.sourceKey
      ? series.sourceKeys.has(entry.sourceKey)
      : series.idBases.has(base) && !shared.has(base);
    if (matches) {
      seen.add(entry.id);
    }
    return matches;
  });
}

export interface SeriesSummary {
  readonly series: EventSeriesGroup;
  readonly path: string;
  readonly upcomingCount: number;
  readonly pastCount: number;
  /** A page exists: at least two dates, one of them upcoming. */
  readonly listed: boolean;
  readonly indexable: boolean;
  readonly lastModified: string | undefined;
}

export function summarizeSeries(
  series: EventSeriesGroup,
  all: readonly EventSeriesGroup[],
  past: readonly PastEventEntry[],
  firstSeenAt: (event: PublishedEvent) => string | undefined = () => undefined,
): SeriesSummary {
  const upcomingCount = series.upcoming.length;
  const pastCount = pastOccurrences(series, all, past).length;
  const total = upcomingCount + pastCount;
  return {
    series,
    path: seriesPath(series.slug),
    upcomingCount,
    pastCount,
    listed: upcomingCount > 0 && total >= MIN_SERIES_OCCURRENCES,
    indexable:
      upcomingCount >= MIN_INDEXABLE_SERIES_UPCOMING ||
      (upcomingCount > 0 && total >= MIN_INDEXABLE_SERIES_TOTAL),
    // The page changes when a date is added; the newest listing's first
    // appearance says when, without moving on every refresh.
    lastModified: series.members
      .map((event) => firstSeenAt(event) ?? event.checkedAt)
      .sort()
      .at(-1),
  };
}

/** Every series that has a page, most upcoming dates first. */
export function listSeriesSummaries(
  events: readonly PublishedEvent[],
  today: string,
  past: readonly PastEventEntry[],
  firstSeenAt?: (event: PublishedEvent) => string | undefined,
): SeriesSummary[] {
  const all = listEventSeries(events, today);
  return all
    .map((series) => summarizeSeries(series, all, past, firstSeenAt))
    .filter((summary) => summary.listed)
    .sort(
      (a, b) =>
        b.upcomingCount - a.upcomingCount ||
        a.series.name.localeCompare(b.series.name),
    );
}

export function findSeries(
  slug: string,
  events: readonly PublishedEvent[],
  today: string,
): EventSeriesGroup | null {
  return (
    listEventSeries(events, today).find((series) => series.slug === slug) ??
    null
  );
}

/** The series an event belongs to, for links from its page. */
export function seriesForEvent(
  event: PublishedEvent,
  events: readonly PublishedEvent[],
  today: string,
): EventSeriesGroup | null {
  const key = seriesKey(event);
  return (
    listEventSeries(events, today).find((series) => series.key === key) ?? null
  );
}
