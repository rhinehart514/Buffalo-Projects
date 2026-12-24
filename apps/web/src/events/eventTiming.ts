import {
  addDays,
  BUFFALO_TIME_ZONE,
  formatClock,
  localWallMinutes,
  todayIso,
} from "@/time/buffaloDate";
import { DAY_MS } from "@/time/duration";

/**
 * When an event happens, as data, and the one place its `dateOrCadence` words
 * are written and read. Records store only the words, since hand-entered rows
 * say things no fields hold ("first Tuesday monthly"). `writeEventWords` and
 * `readEventSchedule` are inverses: change the format in both or in neither.
 * Saves and past refreshes keep the words, so two are compared only through
 * `eventTimeChanged` (eventTimeChanged.ts): a new format is not a new time.
 */

/** One stretch of time as a source stated it; null is what it left out. */
export interface StatedTime {
  readonly startDate: string;
  /** Minutes past midnight in Buffalo; null for an all-day date. */
  readonly startMinutes: number | null;
  /** The last day, when it is another day; null for one day or late night. */
  readonly endDate: string | null;
  readonly endMinutes: number | null;
}

/** A moment on the Buffalo wall clock. */
export interface WallClock {
  readonly date: string;
  readonly minutes: number;
}

/**
 * "2026-09-29 4:30 PM to 6:00 PM", "2026-10-23 7:00 PM to 2026-10-25 7:00 PM",
 * "2026-10-23 to 2026-10-25" or "2026-10-23".
 */
export function writeEventWords(time: StatedTime): string {
  const start =
    time.startMinutes === null
      ? time.startDate
      : `${time.startDate} ${formatClock(time.startMinutes, "6:00 PM")}`;
  const end = [
    time.endDate,
    time.startMinutes === null || time.endMinutes === null
      ? null
      : formatClock(time.endMinutes, "6:00 PM"),
  ].filter((part) => part !== null);
  return end.length > 0 ? `${start} to ${end.join(" ")}` : start;
}

/**
 * True when an end on a later calendar day is a separate day of the event,
 * not a late night: "7 PM to 1 AM" stays one evening, while a 48-hour game
 * jam or a 9 AM to 5 PM two-day summit is a date range.
 */
export function spansDays(
  start: WallClock,
  end: WallClock,
  elapsedMs: number,
): boolean {
  return (
    end.date > start.date &&
    (elapsedMs >= DAY_MS || end.minutes > start.minutes)
  );
}

/** A start and end on the wall clock; a late night keeps no second date. */
export function statedStretch(
  start: WallClock,
  end: WallClock | null,
  elapsedMs: number,
): StatedTime {
  return {
    startDate: start.date,
    startMinutes: start.minutes,
    endDate: end && spansDays(start, end, elapsedMs) ? end.date : null,
    endMinutes: end?.minutes ?? null,
  };
}

export function wallClock(instant: Date): WallClock {
  return { date: todayIso(instant), minutes: localWallMinutes(instant) };
}

/** `statedStretch` between two instants, read on the Buffalo clock. */
export function stretchBetween(start: Date, end: Date | null): StatedTime {
  return statedStretch(
    wallClock(start),
    end && wallClock(end),
    end ? end.getTime() - start.getTime() : 0,
  );
}

/** What an event's words state, and nothing they leave out. */
export interface EventSchedule {
  /** Start dates, ascending: several for a list of sessions, one for a run. */
  readonly dates: readonly string[];
  /** Last day of a continuous run. */
  readonly lastDate: string | null;
  readonly startMinutes: number | null;
  readonly endMinutes: number | null;
  /** The start time is on the first day and the end time on the last. */
  readonly unbroken: boolean;
  /** The words open with a date rather than a cadence ("first Tuesday"). */
  readonly opensWithDate: boolean;
}

const DATE = String.raw`(\d{4}-\d{2}-\d{2})`;
const TIME = String.raw`(\d{1,2})(?::(\d{2}))?\s*(AM|PM)`;
const DATE_RANGE = new RegExp(
  String.raw`\b${DATE}(?:\s+${TIME})?\s+to\s+${DATE}\b(?:\s+${TIME}\b)?`,
  "i",
);
const TIME_RANGE = new RegExp(String.raw`\b${TIME}(?:\s+to\s+${TIME})?`, "i");
const ANY_DATE = new RegExp(String.raw`\b${DATE}\b`, "g");

function minutesOf(
  hour: string | undefined,
  minute: string | undefined,
  half: string | undefined,
): number | null {
  return hour === undefined || half === undefined
    ? null
    : (Number(hour) % 12) * 60 +
        (half.toUpperCase() === "PM" ? 12 * 60 : 0) +
        Number(minute ?? "0");
}

/** Reads what `writeEventWords` writes, and what people type in its place. */
export function readEventSchedule(words: string): EventSchedule {
  const [, firstDate, h1, m1, half1, lastDate = null, h2, m2, half2] =
    DATE_RANGE.exec(words) ?? [];
  const runStart = minutesOf(h1, m1, half1);
  const runEnd = minutesOf(h2, m2, half2);
  const unbroken = runStart !== null && runEnd !== null;
  const [, hour, minute, half, endHour, endMinute, endHalf] =
    TIME_RANGE.exec(words) ?? [];
  return {
    dates: firstDate
      ? [firstDate]
      : [
          ...new Set([...words.matchAll(ANY_DATE)].map(([date]) => date)),
        ].sort(),
    lastDate,
    startMinutes: unbroken ? runStart : minutesOf(hour, minute, half),
    endMinutes: unbroken ? runEnd : minutesOf(endHour, endMinute, endHalf),
    unbroken,
    opensWithDate: /^\d{4}-\d{2}-\d{2}/u.test(words),
  };
}

export interface LocalEventTiming {
  startDate: string;
  endDate: string;
  startMinutes: number | null;
  endMinutes: number | null;
}

/**
 * The occurrence on `date`, or the first one. A timed event whose host
 * published no end is given an hour, which is fine for a calendar but not a
 * stated fact: `EventSchedule.endMinutes` says whether there was one.
 */
export function scheduleTiming(
  schedule: EventSchedule,
  date: string | null,
): LocalEventTiming | null {
  const { dates, lastDate, startMinutes, endMinutes } = schedule;
  const [firstDate] = dates;
  const startDate = date ?? firstDate;
  if (!startDate) {
    return null;
  }
  if (schedule.unbroken && firstDate && lastDate) {
    return {
      startDate: firstDate,
      endDate: lastDate,
      startMinutes,
      endMinutes,
    };
  }
  const lastDay = lastDate && startDate === firstDate ? lastDate : startDate;
  if (startMinutes === null) {
    return { startDate, endDate: lastDay, startMinutes, endMinutes: null };
  }
  const end = endMinutes ?? startMinutes + 60;
  return {
    startDate,
    endDate:
      lastDay === startDate && end <= startMinutes
        ? addDays(lastDay, 1)
        : lastDay,
    startMinutes,
    endMinutes: end,
  };
}

/** `scheduleTiming` for a caller holding only the words. */
export function parseLocalEventTiming(
  dateOrCadence: string,
  upcomingDate: string | null,
): LocalEventTiming | null {
  return scheduleTiming(readEventSchedule(dateOrCadence), upcomingDate);
}

/** "-04:00" for a Buffalo wall-clock date, so a reader gets local time. */
export function buffaloOffset(date: string): string {
  const name = new Intl.DateTimeFormat("en-US", {
    timeZone: BUFFALO_TIME_ZONE,
    timeZoneName: "longOffset",
  })
    .formatToParts(new Date(`${date}T12:00:00Z`))
    .find((part) => part.type === "timeZoneName")?.value;
  return name?.replace("GMT", "") || "-05:00";
}

/** A Buffalo wall-clock time as ISO 8601 with its offset; the bare date without one. */
export function buffaloDateTime(date: string, minutes: number | null): string {
  if (minutes === null) {
    return date;
  }
  const hours = String(Math.floor(minutes / 60)).padStart(2, "0");
  const mins = String(minutes % 60).padStart(2, "0");
  return `${date}T${hours}:${mins}:00${buffaloOffset(date)}`;
}

export interface LocalEventTimes {
  /** ISO 8601 with offset when the host stated a time, else the date alone. */
  readonly start: string | null;
  /** Only what the host stated: an end time, or the last day of a range. */
  readonly end: string | null;
  readonly timeZone: typeof BUFFALO_TIME_ZONE;
}

/**
 * Structured local start and end for agents. Never invents an end: the
 * one-hour default calendars use stays out unless the host stated an end.
 */
export function localEventTimes(
  timing: LocalEventTiming | null,
  dateOrCadence: string,
): LocalEventTimes {
  if (!timing) {
    return { start: null, end: null, timeZone: BUFFALO_TIME_ZONE };
  }
  const statedEnd = readEventSchedule(dateOrCadence).endMinutes !== null;
  const end =
    timing.startMinutes !== null
      ? statedEnd
        ? buffaloDateTime(timing.endDate, timing.endMinutes)
        : null
      : timing.endDate !== timing.startDate
        ? timing.endDate
        : null;
  return {
    start: buffaloDateTime(timing.startDate, timing.startMinutes),
    end,
    timeZone: BUFFALO_TIME_ZONE,
  };
}
