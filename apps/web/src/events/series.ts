import type { DatedEvent } from "./datedEvents";
import {
  eventIdDate,
  seriesKey,
  sourceKey,
  seriesSlug as slugify,
} from "./identity";
import { mostCommon } from "./pageText";
import { eventUpcomingDate, searchIndexedEventIds } from "./publicIndex";
import type { PublishedEvent } from "./schema";

/**
 * Recurring programs: every published event one host lists under one name
 * (a weekly coffee club, a library LEGO Club at nine branches, eight nights
 * of one show). The series page is the one page for all of its dates. Each
 * date keeps an address for saves, calendars and "I'm going", out of search.
 *
 * Grouping uses host and name, with the host read
 * through its resolved organization so "Buffalo & Erie County Public Library"
 * and "Buffalo and Erie County Public Library" are one host.
 */

/** A series page exists once the program has this many dates in total. */
export const MIN_SERIES_OCCURRENCES = 2;
/** Indexed with at least this many upcoming dates… */
export const MIN_INDEXABLE_SERIES_UPCOMING = 2;
/** …or this many dates counting the ones already past. */
export const MIN_INDEXABLE_SERIES_TOTAL = 3;

export interface EventSeriesGroup {
  readonly key: string;
  readonly slug: string;
  readonly name: string;
  readonly host: string;
  readonly organizationId: string;
  /** Published events in the series, earliest upcoming first. */
  readonly members: readonly PublishedEvent[];
  /** Every upcoming date across the members, ascending. */
  readonly upcoming: readonly DatedEvent[];
  /** Event ids with their date suffix removed: "lego-club". */
  readonly idBases: ReadonlySet<string>;
  /** Lowercased host and name as sources wrote them, for raw records. */
  readonly sourceKeys: ReadonlySet<string>;
}

/** A dated event that already happened, from the ledger or the records. */
export interface PastEventEntry {
  readonly id: string;
  readonly date: string;
  /**
   * `sourceKey` of the record when it is still in the records, or of the host
   * and name the ledger kept when it ended.
   */
  readonly sourceKey?: string | undefined;
  /** The host and name the source listed it under, when known. */
  readonly host?: string | undefined;
  readonly name?: string | undefined;
}

export function seriesPath(slug: string): string {
  return `/events/series/${encodeURIComponent(slug)}`;
}

/** An event's dates from its next one on; a continuous run counts once. */
export function upcomingDates(event: PublishedEvent, today: string): string[] {
  const first = eventUpcomingDate(event, today);
  if (!first) {
    return [];
  }
  // A continuous multi-day event is one occurrence, however long it runs.
  return event.occurrenceDates.filter((date) => date >= first);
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
      const name = mostCommon(members.map((event) => event.name.trim())) ?? key;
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

/**
 * `pastOccurrences` for every series at once, keyed by series key: one pass
 * over the past entries instead of one per series.
 */
export function pastBySeries(
  all: readonly EventSeriesGroup[],
  past: readonly PastEventEntry[],
): Map<string, PastEventEntry[]> {
  const bySource = new Map<string, string[]>();
  const byBase = new Map<string, string | null>();
  for (const series of all) {
    for (const key of series.sourceKeys) {
      const owners = bySource.get(key);
      if (owners) {
        owners.push(series.key);
      } else {
        bySource.set(key, [series.key]);
      }
    }
    for (const base of series.idBases) {
      const owner = byBase.get(base);
      byBase.set(
        base,
        owner === undefined || owner === series.key ? series.key : null,
      );
    }
  }
  // By id, so an entry listed twice counts once in each series it belongs to.
  const matched = new Map<string, Map<string, PastEventEntry>>();
  const add = (key: string, entry: PastEventEntry) => {
    const entries = matched.get(key);
    if (!entries) {
      matched.set(key, new Map([[entry.id, entry]]));
    } else if (!entries.has(entry.id)) {
      entries.set(entry.id, entry);
    }
  };
  for (const entry of past) {
    if (entry.sourceKey) {
      for (const key of bySource.get(entry.sourceKey) ?? []) {
        add(key, entry);
      }
    } else {
      const key = byBase.get(eventIdDate(entry.id).base);
      if (key) {
        add(key, entry);
      }
    }
  }
  return new Map(
    [...matched].map(([key, entries]) => [key, [...entries.values()]]),
  );
}

/**
 * The events whose own pages search engines may list: one per host and name,
 * and none whose series has a page with two or more dates to come.
 */
export function searchedEventIds(
  events: readonly PublishedEvent[],
  today: string,
): Set<string> {
  const onShowPages = new Set(
    listEventSeries(events, today)
      .filter(({ upcoming }) => upcoming.length >= MIN_SERIES_OCCURRENCES)
      .flatMap(({ members }) => members.map(({ id }) => id)),
  );
  return new Set(
    [...searchIndexedEventIds(events, today)].filter(
      (id) => !onShowPages.has(id),
    ),
  );
}

export interface SeriesSummary {
  readonly series: EventSeriesGroup;
  readonly path: string;
  readonly upcomingCount: number;
  readonly pastCount: number;
  /** A page exists: at least two dates, one of them upcoming. */
  readonly listed: boolean;
  readonly indexable: boolean;
}

function summaryOf(series: EventSeriesGroup, pastCount: number): SeriesSummary {
  const upcomingCount = series.upcoming.length;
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
  };
}

/** One series. For several, `summarizeManySeries` reads the past dates once. */
export function summarizeSeries(
  series: EventSeriesGroup,
  all: readonly EventSeriesGroup[],
  past: readonly PastEventEntry[],
): SeriesSummary {
  return summaryOf(series, pastOccurrences(series, all, past).length);
}

export function summarizeManySeries(
  some: readonly EventSeriesGroup[],
  all: readonly EventSeriesGroup[],
  past: readonly PastEventEntry[],
): SeriesSummary[] {
  const matched = pastBySeries(all, past);
  return some.map((series) =>
    summaryOf(series, matched.get(series.key)?.length ?? 0),
  );
}

/** Every series that has a page, most upcoming dates first. */
export function listSeriesSummaries(
  events: readonly PublishedEvent[],
  today: string,
  past: readonly PastEventEntry[],
): SeriesSummary[] {
  const all = listEventSeries(events, today);
  return summarizeManySeries(all, all, past)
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
