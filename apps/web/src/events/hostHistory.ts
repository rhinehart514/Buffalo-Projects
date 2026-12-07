import { normalizedName } from "./identity";
import type { PublishedEvent } from "./schema";
import {
  listEventSeries,
  pastBySeries,
  pastOccurrences,
  seriesPath,
  upcomingDates,
  type EventSeriesGroup,
  type PastEventEntry,
} from "./series";

import { formatBuffaloDate } from "@/time/buffaloDate";

/**
 * The lasting record of what a host and each of its series have run, built
 * only from dates Buffalo Projects observed in its sources: past dates kept in
 * the records and the first-seen ledger, plus the dates listed now. It counts
 * and dates; it never names a cadence. "A date in every month from March to
 * December" is stated only when every one of those months had a listed date.
 */

/** Months with a date in each, stated only from this many months on. */
export const MIN_EVERY_MONTH_SPAN = 3;

export interface ObservedDates {
  readonly pastCount: number;
  readonly upcomingCount: number;
  /** The earliest date on record, past or upcoming. */
  readonly firstDate: string | null;
  readonly lastPastDate: string | null;
  readonly nextDate: string | null;
  /**
   * Set when every calendar month from the first date on record to the last
   * had at least one date, across at least MIN_EVERY_MONTH_SPAN months.
   */
  readonly everyMonth: { from: string; to: string; months: number } | null;
}

export interface SeriesHistory extends ObservedDates {
  readonly name: string;
  readonly host: string;
  /** The series page while it has one: upcoming dates keep it listed. */
  readonly path: string | null;
}

export interface HostHistory extends ObservedDates {
  readonly host: string;
  /** Programs with at least two dates on record, most dates first. */
  readonly series: readonly SeriesHistory[];
}

function monthIndex(date: string): number {
  return Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7)) - 1;
}

export function observedDates(
  past: readonly string[],
  upcoming: readonly string[],
): ObservedDates {
  const pastSorted = [...past].sort();
  const upcomingSorted = [...upcoming].sort();
  const all = [...pastSorted, ...upcomingSorted].sort();
  const first = all[0] ?? null;
  const last = all.at(-1) ?? null;
  let everyMonth: ObservedDates["everyMonth"] = null;
  if (first && last) {
    const months = monthIndex(last) - monthIndex(first) + 1;
    const seen = new Set(all.map(monthIndex));
    if (months >= MIN_EVERY_MONTH_SPAN && seen.size === months) {
      everyMonth = { from: first, to: last, months };
    }
  }
  return {
    pastCount: pastSorted.length,
    upcomingCount: upcomingSorted.length,
    firstDate: first,
    lastPastDate: pastSorted.at(-1) ?? null,
    nextDate: upcomingSorted[0] ?? null,
    everyMonth,
  };
}

/** One series, with every past date the records and ledger hold for it. */
export function seriesHistory(
  series: EventSeriesGroup,
  all: readonly EventSeriesGroup[],
  past: readonly PastEventEntry[],
): SeriesHistory {
  const pastDates = pastOccurrences(series, all, past).map(
    (entry) => entry.date,
  );
  return {
    name: series.name,
    host: series.host,
    path: seriesPath(series.slug),
    ...observedDates(
      pastDates,
      series.upcoming.map(({ date }) => date),
    ),
  };
}

const hostKey = (host: string) => host.trim().toLowerCase();

/** Every past and upcoming date on record for one host, matched by name. */
function hostRecordDates(
  host: string,
  events: readonly PublishedEvent[],
  today: string,
  past: readonly PastEventEntry[],
) {
  const key = hostKey(host);
  const all = listEventSeries(events, today);
  const current = all.filter((series) =>
    series.members.some((event) => hostKey(event.host) === key),
  );
  const pastById = new Map<string, PastEventEntry>();
  for (const entry of past) {
    if (entry.host !== undefined && hostKey(entry.host) === key) {
      pastById.set(entry.id, entry);
    }
  }
  const seriesPast = pastBySeries(all, past);
  for (const series of current) {
    for (const entry of seriesPast.get(series.key) ?? []) {
      pastById.set(entry.id, entry);
    }
  }
  const upcoming = events
    .filter((event) => hostKey(event.host) === key)
    .flatMap((event) => upcomingDates(event, today));
  return { all, current, seriesPast, pastById, upcoming };
}

/**
 * Everything on record for one host, matched by the host name as sources
 * wrote it. Past dates the ledger holds without a host (folded before hosts
 * were kept) count only through one of the host's current series.
 */
export function hostHistory(
  host: string,
  events: readonly PublishedEvent[],
  today: string,
  past: readonly PastEventEntry[],
): HostHistory | null {
  const { current, seriesPast, pastById, upcoming } = hostRecordDates(
    host,
    events,
    today,
    past,
  );
  if (pastById.size === 0 && upcoming.length === 0) {
    return null;
  }

  const claimed = new Set<string>();
  const series: SeriesHistory[] = current.map((group) => {
    const matched = seriesPast.get(group.key) ?? [];
    for (const entry of matched) {
      claimed.add(entry.id);
    }
    return {
      name: group.name,
      host: group.host,
      path: seriesPath(group.slug),
      ...observedDates(
        matched.map((entry) => entry.date),
        group.upcoming.map(({ date }) => date),
      ),
    };
  });
  // Programs with no date listed now still belong to the record.
  const pastOnly = new Map<string, PastEventEntry[]>();
  for (const entry of pastById.values()) {
    if (claimed.has(entry.id) || !entry.name) {
      continue;
    }
    const name = normalizedName(entry.name);
    pastOnly.set(name, [...(pastOnly.get(name) ?? []), entry]);
  }
  for (const entries of pastOnly.values()) {
    series.push({
      name: entries[0]!.name!.trim(),
      host: entries[0]!.host!.trim(),
      path: null,
      ...observedDates(
        entries.map((entry) => entry.date),
        [],
      ),
    });
  }
  const recorded = series
    .filter((item) => item.pastCount + item.upcomingCount >= 2)
    .sort(
      (a, b) =>
        b.pastCount + b.upcomingCount - (a.pastCount + a.upcomingCount) ||
        a.name.localeCompare(b.name),
    );
  const name =
    current[0]?.host ?? [...pastById.values()][0]?.host?.trim() ?? host.trim();
  return {
    host: name,
    series: recorded,
    ...observedDates(
      [...pastById.values()].map((entry) => entry.date),
      upcoming,
    ),
  };
}

/**
 * What an event page says about the record behind it: its series' past
 * dates, and its host's past events when the host has run more than this
 * one series. Null where nothing is past.
 */
export function eventHistoryLines(
  event: PublishedEvent,
  events: readonly PublishedEvent[],
  today: string,
  past: readonly PastEventEntry[],
): { series: string | null; host: string | null } {
  const all = listEventSeries(events, today);
  const group = all.find((series) =>
    series.members.some((member) => member.id === event.id),
  );
  const seriesRecord = group ? seriesHistory(group, all, past) : null;
  const hostRecord = hostHistory(event.host, events, today, past);
  return {
    series: seriesRecord ? historySentence(seriesRecord, "date", today) : null,
    host:
      hostRecord && hostRecord.pastCount > (seriesRecord?.pastCount ?? 0)
        ? historySentence(hostRecord, "event", today)
        : null,
  };
}

/**
 * The record line for an Organization's page: the host its listed events name
 * with the most past events on record. Null when nothing is past.
 */
export function organizationEventHistory(
  organizationId: string,
  events: readonly PublishedEvent[],
  today: string,
  past: readonly PastEventEntry[],
): string | null {
  const hosts = new Set(
    events
      .filter((event) => event.organization.id === organizationId)
      .map((event) => event.host.trim()),
  );
  const best = [...hosts]
    .map((host) => hostHistory(host, events, today, past))
    .filter((record) => record !== null)
    .sort((a, b) => b.pastCount - a.pastCount)[0];
  return best ? historySentence(best, "event", today) : null;
}

function plural(n: number, one: string): string {
  return `${n.toLocaleString("en-US")} ${n === 1 ? one : `${one}s`}`;
}

const monthYear = (date: string) =>
  formatBuffaloDate(date, { month: "long", day: undefined, year: "numeric" });
const dayLabel = (date: string, today?: string) =>
  formatBuffaloDate(date, {
    month: "short",
    day: "numeric",
    year:
      today !== undefined && date.slice(0, 4) === today.slice(0, 4)
        ? undefined
        : "numeric",
  });

/**
 * "14 past dates on record since March 2025, with a listed date in every month
 * from March 2025 to December 2026. Next on Dec 3." Null with nothing past:
 * the upcoming dates already say the rest.
 */
export function historySentence(
  dates: ObservedDates,
  unit: "date" | "event",
  today?: string,
): string | null {
  if (dates.pastCount === 0 || !dates.firstDate) {
    return null;
  }
  const parts = [
    `${plural(dates.pastCount, `past ${unit}`)} on record since ${monthYear(dates.firstDate)}`,
  ];
  if (dates.everyMonth) {
    parts[0] += `, with a listed date in every month from ${monthYear(dates.everyMonth.from)} to ${monthYear(dates.everyMonth.to)}`;
  }
  const sentences = [`${parts[0]}.`];
  if (dates.nextDate) {
    sentences.push(`Next on ${dayLabel(dates.nextDate, today)}.`);
  } else if (dates.lastPastDate) {
    sentences.push(
      `Last on ${dayLabel(dates.lastPastDate, today)}; no date is listed now.`,
    );
  }
  return sentences.join(" ");
}

/** One calendar month of a host's record: dates on record, past and listed. */
export interface EventMonth {
  /** YYYY-MM. */
  readonly month: string;
  readonly past: number;
  readonly upcoming: number;
}

const monthKey = (index: number) =>
  `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;

/**
 * An Organization's events on record by month, for the host its listed
 * events name with the most past dates: every month from the first date on
 * record through the last listed one (at most `limit`, the latest kept),
 * empty months included so a gap reads as a gap. Empty when nothing is past:
 * one month of listings is not a record.
 */
export function organizationEventMonths(
  organizationId: string,
  events: readonly PublishedEvent[],
  today: string,
  past: readonly PastEventEntry[],
  limit = 12,
): readonly EventMonth[] {
  const hosts = new Set(
    events
      .filter((event) => event.organization.id === organizationId)
      .map((event) => event.host.trim()),
  );
  const best = [...hosts]
    .map((host) => hostRecordDates(host, events, today, past))
    .sort((a, b) => b.pastById.size - a.pastById.size)[0];
  if (!best || best.pastById.size === 0) {
    return [];
  }
  const counts = new Map<number, { past: number; upcoming: number }>();
  const add = (date: string, kind: "past" | "upcoming") => {
    const index = monthIndex(date);
    const month = counts.get(index) ?? { past: 0, upcoming: 0 };
    counts.set(index, { ...month, [kind]: month[kind] + 1 });
  };
  for (const entry of best.pastById.values()) {
    add(entry.date, "past");
  }
  for (const date of best.upcoming) {
    add(date, "upcoming");
  }
  const indexes = [...counts.keys()];
  const last = Math.max(...indexes);
  const first = Math.max(Math.min(...indexes), last - limit + 1);
  const months: EventMonth[] = [];
  for (let index = first; index <= last; index += 1) {
    const month = counts.get(index) ?? { past: 0, upcoming: 0 };
    months.push({ month: monthKey(index), ...month });
  }
  return months;
}
