import type { EventKind } from "@buffalo/schema";

// Our own measures of a Project and a Team (docs/product.md, 12/14). Pure: the
// caller hands it only evidence a connected source read (sourceStandsBehind),
// never a typed note or a number someone stated. They measure Projects and
// Teams, never people. Days are Buffalo days.

/** Twelve weeks, the window every chart shares. */
export const MEASURE_DAYS = 84;
const WEEKS = MEASURE_DAYS / 7;
/** Pace needs this many active days in its 28-day base before it says anything. */
const PACE_FLOOR = 5;
/** Evidence less than this far apart is one sitting. */
const SESSION_GAP_MS = 90 * 60_000;
/** A sitting with one piece of evidence still took some time. */
const SESSION_PAD_MINUTES = 15;
/** A quiet stretch this long greys a row. */
export const QUIET_DAYS = 14;
const ZONE = "America/New_York";

export interface MeasureEvent {
  readonly kind: EventKind;
  /** When it happened, as the source said. */
  readonly at: string;
}

export interface QuietStretch {
  /** Index into the window of the first quiet day. */
  readonly start: number;
  readonly days: number;
  /** Still quiet today. */
  readonly open: boolean;
}

export interface ProjectMeasures {
  /** One entry per day, oldest first: 1 when any evidence landed. */
  readonly days: readonly (0 | 1)[];
  /** Active days in each of the twelve weeks. */
  readonly weekDays: readonly number[];
  /** Active days in the last 28. */
  readonly daysWorked: number;
  /** Active days this week ÷ the 28-day weekly average, per day; null below the floor. */
  readonly pace: readonly (number | null)[];
  readonly quiet: readonly QuietStretch[];
  readonly longestQuiet: number | null;
  /** Per week: days with evidence, days something went live, days something sold. */
  readonly happened: readonly {
    readonly made: number;
    readonly live: number;
    readonly sold: number;
  }[];
  /** Days something went live ÷ active days, over the window; null with no deploy or release ever. */
  readonly wentLive: number | null;
  /** Sittings per week, and the median sitting in minutes per week. */
  readonly sessions: readonly number[];
  readonly sessionMinutes: readonly (number | null)[];
  /** Evidence by weekday (Monday first) and hour, Buffalo time. */
  readonly when: readonly (readonly number[])[];
  readonly busiestHour: number | null;
  /** Share of evidence between 10pm and 6am. */
  readonly lateShare: number | null;
}

const LIVE_KINDS: ReadonlySet<EventKind> = new Set(["deploy", "release"]);
const SOLD_KINDS: ReadonlySet<EventKind> = new Set(["order"]);

const dayFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const partsFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: ZONE,
  weekday: "short",
  hour: "numeric",
  hourCycle: "h23",
});
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** Buffalo calendar day as a day number, so differences are whole days. */
function dayNumber(instant: number): number {
  return Math.floor(
    Date.parse(`${dayFormat.format(instant)}T00:00:00Z`) / 86_400_000,
  );
}

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[mid]!
    : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

const sum = (values: readonly number[]) => values.reduce((a, b) => a + b, 0);

/**
 * Pace per day from a run of active days (1 worked, 0 not), oldest first:
 * the last 7 days against the 28-day weekly average; null below the floor
 * and for the first 27 days, which have no full base.
 */
export function paceOf(days: readonly (0 | 1)[]): (number | null)[] {
  return days.map((_, d) => {
    if (d < 27) {
      return null;
    }
    const base = sum(days.slice(d - 27, d + 1));
    return base < PACE_FLOOR
      ? null
      : sum(days.slice(d - 6, d + 1)) / (base / 4);
  });
}

export function projectMeasures(
  events: readonly MeasureEvent[],
  now: Date,
): ProjectMeasures {
  const today = dayNumber(now.getTime());
  const first = today - MEASURE_DAYS + 1;
  const inWindow = events
    .map((event) => ({ kind: event.kind, at: Date.parse(event.at) }))
    .filter(
      (event) =>
        Number.isFinite(event.at) &&
        event.at <= now.getTime() &&
        dayNumber(event.at) >= first,
    )
    .sort((a, b) => a.at - b.at);

  const days: (0 | 1)[] = Array.from({ length: MEASURE_DAYS }, () => 0);
  const live = new Set<number>();
  const sold = new Set<number>();
  for (const event of inWindow) {
    const index = dayNumber(event.at) - first;
    days[index] = 1;
    if (LIVE_KINDS.has(event.kind)) {
      live.add(index);
    }
    if (SOLD_KINDS.has(event.kind)) {
      sold.add(index);
    }
  }
  const week = (w: number) => days.slice(w * 7, w * 7 + 7);
  const weekDays = Array.from({ length: WEEKS }, (_, w) => sum(week(w)));
  const countIn = (set: Set<number>, w: number) =>
    [...set].filter((d) => d >= w * 7 && d < w * 7 + 7).length;

  const pace = paceOf(days);

  const active = days.flatMap((on, d) => (on ? [d] : []));
  const quiet: QuietStretch[] = [];
  for (let i = 1; i < active.length; i += 1) {
    const gap = active[i]! - active[i - 1]! - 1;
    if (gap > 0) {
      quiet.push({ start: active[i - 1]! + 1, days: gap, open: false });
    }
  }
  const last = active.at(-1);
  if (last !== undefined && last < MEASURE_DAYS - 1) {
    quiet.push({ start: last + 1, days: MEASURE_DAYS - 1 - last, open: true });
  }

  const sittings: { start: number; end: number }[] = [];
  for (const event of inWindow) {
    const open = sittings.at(-1);
    if (open && event.at - open.end <= SESSION_GAP_MS) {
      open.end = event.at;
    } else {
      sittings.push({ start: event.at, end: event.at });
    }
  }
  const byWeek = Array.from({ length: WEEKS }, () => [] as number[]);
  for (const sitting of sittings) {
    const w = Math.floor((dayNumber(sitting.start) - first) / 7);
    byWeek[w]!.push(
      (sitting.end - sitting.start) / 60_000 + SESSION_PAD_MINUTES,
    );
  }

  const when = WEEKDAYS.map(() => Array.from({ length: 24 }, () => 0));
  for (const event of inWindow) {
    const parts = partsFormat.formatToParts(event.at);
    const weekday = WEEKDAYS.indexOf(
      parts.find((p) => p.type === "weekday")!.value,
    );
    const hour = Number(parts.find((p) => p.type === "hour")!.value) % 24;
    when[weekday]![hour]! += 1;
  }
  const hours = Array.from({ length: 24 }, (_, h) =>
    sum(when.map((row) => row[h]!)),
  );
  const total = sum(hours);
  const late = sum(hours.filter((_, h) => h >= 22 || h < 6));

  const everLive = events.some((event) => LIVE_KINDS.has(event.kind));
  return {
    days,
    weekDays,
    daysWorked: sum(days.slice(-28)),
    pace,
    quiet,
    longestQuiet: active.length
      ? Math.max(0, ...quiet.map((q) => q.days))
      : null,
    happened: weekDays.map((made, w) => ({
      made,
      live: countIn(live, w),
      sold: countIn(sold, w),
    })),
    wentLive: everLive && active.length ? live.size / active.length : null,
    sessions: byWeek.map((w) => w.length),
    sessionMinutes: byWeek.map((w) =>
      w.length ? Math.round(median(w)) : null,
    ),
    when,
    busiestHour: total ? hours.indexOf(Math.max(...hours)) : null,
    lateShare: total ? late / total : null,
  };
}

/**
 * How many projects a team is really working on: 1 ÷ Σ share² of active days
 * (an effective number). One project with all the days is 1; eight equal
 * projects are 8. Null when nothing happened.
 */
export function projectsReallyWorkedOn(
  activeDays: readonly number[],
): number | null {
  const total = sum(activeDays);
  if (!total) {
    return null;
  }
  return 1 / sum(activeDays.map((days) => (days / total) ** 2));
}

/** The same, week by week, from each project's weekDays. */
export function projectsReallyWorkedOnByWeek(
  projects: readonly Pick<ProjectMeasures, "weekDays">[],
): (number | null)[] {
  return Array.from({ length: WEEKS }, (_, w) =>
    projectsReallyWorkedOn(projects.map((p) => p.weekDays[w] ?? 0)),
  );
}
