import {
  changelogPath,
  liveReleases,
  releaseDay,
  RELEASES,
  type Release,
  type ReleaseLink,
} from "@/releases/releases";
import { weekday, isWeekend, addDays, todayIso } from "@/time/buffaloDate";

/**
 * The one daily log behind What's new, the sidebar's shipped line, the nav
 * ticker and /changelog. It reads only live releases, so nothing here can
 * show a change before it ships.
 */
export interface ShipEntry {
  /** `date:id`, unique across the log. */
  key: string;
  /** Buffalo date it went live, YYYY-MM-DD. */
  date: string;
  title: string;
  says: string;
  /** Where it lives, from its first link: PROJECTS, FUNDING, DEVELOPERS. */
  area: string;
  href: string;
  links: readonly ReleaseLink[];
}

export interface Streak {
  /**
   * Weekdays in a row with a ship, ending today or, before today's ship, the
   * weekday before. Nothing ships on a weekend, so one never breaks the run:
   * the same count /releases numbers its days by.
   */
  days: number;
  /** First day of the run, YYYY-MM-DD; null with no ships. */
  since: string | null;
  /** Changes shipped since the run began. */
  changes: number;
  shippedToday: boolean;
}

export function shipLog(
  today: string = todayIso(),
  releases: readonly Release[] = RELEASES,
): ShipEntry[] {
  return liveReleases(today, releases).flatMap((release) =>
    release.items.map((item) => {
      const first = item.links[0];
      return {
        key: `${release.date}:${item.id}`,
        date: release.date,
        title: item.title,
        says: item.says,
        area: areaOf(first?.href),
        href: changelogPath(release.date, item),
        links: item.links,
      };
    }),
  );
}

function areaOf(href: string | undefined): string {
  const segment = href?.replace(/^\/+/, "").split(/[/#?.]/)[0] ?? "";
  return segment ? segment.toUpperCase() : "BUFFALO";
}

function weekdayBefore(day: string): string {
  let before = addDays(day, -1);
  while (isWeekend(before)) {
    before = addDays(before, -1);
  }
  return before;
}

/** Weekdays shipped in a row, counted from the log alone. */
export function shippedStreak(
  log: readonly ShipEntry[],
  today: string = todayIso(),
): Streak {
  const days = new Set(log.map((entry) => entry.date));
  const shippedToday = days.has(today);
  let cursor = shippedToday && !isWeekend(today) ? today : weekdayBefore(today);
  let since: string | null = null;
  let count = 0;
  while (days.has(cursor)) {
    count += 1;
    since = cursor;
    cursor = weekdayBefore(cursor);
  }
  return {
    days: count,
    since,
    changes: since ? log.filter((entry) => entry.date >= since).length : 0,
    shippedToday,
  };
}

/** What shipped after the day this person last looked; everything if never. */
export function newSince(
  log: readonly ShipEntry[],
  seen: string | null,
): ShipEntry[] {
  return seen ? log.filter((entry) => entry.date > seen) : [...log];
}

/** Ship days, newest first, each with its entries. */
export function byDay(
  log: readonly ShipEntry[],
): { date: string; entries: ShipEntry[] }[] {
  const days = new Map<string, ShipEntry[]>();
  for (const entry of log) {
    days.set(entry.date, [...(days.get(entry.date) ?? []), entry]);
  }
  return [...days].map(([date, entries]) => ({ date, entries }));
}

const WEEKDAY = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  timeZone: "UTC",
});
const MONTH_DAY = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

/** "Friday" within the last week, else "Dec 3". */
export function sinceLabel(day: string, today: string = todayIso()): string {
  const date = new Date(`${day}T12:00:00Z`);
  return day > addDays(today, -7)
    ? WEEKDAY.format(date)
    : MONTH_DAY.format(date);
}

export function stampParts(day: string): { day: string; month: string } {
  const date = new Date(`${day}T12:00:00Z`);
  return {
    day: String(date.getUTCDate()),
    month: date
      .toLocaleString("en-US", { month: "short", timeZone: "UTC" })
      .toUpperCase(),
  };
}

/**
 * Weekdays of the holiday run, before today, with nothing shipped since the
 * first ship. A daily release was only promised for the run, so no day after
 * it can be missed.
 */
export function missedDays(
  log: readonly ShipEntry[],
  today: string = todayIso(),
): number {
  const days = new Set(log.map((entry) => entry.date));
  const first = log[log.length - 1]?.date;
  let missed = 0;
  for (let day = first; day && day < today; day = addDays(day, 1)) {
    if (!days.has(day) && releaseDay(day) !== null) {
      missed += 1;
    }
  }
  return missed;
}

export interface StreakCell {
  date: string;
  count: number;
  /** 0 nothing, 1 to 4 by how much shipped. */
  level: 0 | 1 | 2 | 3 | 4;
  future: boolean;
}

/** Weeks (Sunday first) of one square per day, ending with today's week. */
export function streakWeeks(
  log: readonly ShipEntry[],
  today: string = todayIso(),
  weeks = 28,
): StreakCell[][] {
  const counts = new Map<string, number>();
  for (const entry of log) {
    counts.set(entry.date, (counts.get(entry.date) ?? 0) + 1);
  }
  const start = addDays(today, -weekday(today) - (weeks - 1) * 7);
  return Array.from({ length: weeks }, (_, week) =>
    Array.from({ length: 7 }, (_, dow) => {
      const date = addDays(start, week * 7 + dow);
      const count = counts.get(date) ?? 0;
      const level =
        count === 0 ? 0 : count === 1 ? 1 : count <= 3 ? 2 : count <= 5 ? 3 : 4;
      return { date, count, level, future: date > today };
    }),
  );
}
