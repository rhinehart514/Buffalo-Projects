import { DAY_MS } from "./duration";

export const BUFFALO_TIME_ZONE = "America/New_York";

const calendarFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: BUFFALO_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function todayIso(now = new Date()): string {
  const parts = calendarFormatter.formatToParts(now);
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";
  return `${value("year")}-${value("month")}-${value("day")}`;
}

/** A zone-less date or local time: the calendar day it names. */
const CALENDAR_DAY =
  /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?)?$/;
/**
 * Exactly midnight UTC. Date-only sources (SuccessFactors RSS "Wed, 24 Sep
 * 2026 00:00:00 GMT", Consider "2026-10-05T00:00:00Z") arrive this way; read
 * as an instant, they would show the day before in Buffalo.
 */
const UTC_MIDNIGHT =
  /^\d{4}-\d{2}-\d{2}T00:00(?::00(?:\.0+)?)?(?:Z|[+-]00:?00)$/;

export function formatBuffaloDate(
  value: string,
  options: Intl.DateTimeFormatOptions = {},
): string {
  const date =
    CALENDAR_DAY.test(value) || UTC_MIDNIGHT.test(value)
      ? new Date(`${value.slice(0, 10)}T12:00:00Z`)
      : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return new Intl.DateTimeFormat("en-US", {
    timeZone: BUFFALO_TIME_ZONE,
    month: "long",
    day: "numeric",
    year: "numeric",
    ...options,
  }).format(date);
}

/** An instant's day in Buffalo: "Dec 22". */
export const MONTH_DAY = new Intl.DateTimeFormat("en-US", {
  timeZone: BUFFALO_TIME_ZONE,
  month: "short",
  day: "numeric",
});

/** An instant on the Buffalo clock: "6:30 PM". */
export const CLOCK = new Intl.DateTimeFormat("en-US", {
  timeZone: BUFFALO_TIME_ZONE,
  hour: "numeric",
  minute: "2-digit",
});

/** The months as people write them, in order, for reading a written date. */
export const MONTH_NAMES = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
];

/** A calendar day ("2026-12-22") as people read it: "Dec 22". */
export function dayWords(day: string): string {
  return formatBuffaloDate(day, { month: "short", year: undefined });
}

export function dayNumber(day: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/u.test(day)) {
    throw new RangeError("Use YYYY-MM-DD");
  }
  const date = new Date(`${day}T00:00:00.000Z`);
  if (
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== day
  ) {
    throw new RangeError("Invalid calendar day");
  }
  return date.getTime() / DAY_MS;
}

/** The Buffalo calendar day of an instant, counted so differences are whole days. */
export function buffaloDayNumber(instant: number): number {
  return dayNumber(todayIso(new Date(instant)));
}

/** 0 is Sunday, as JavaScript counts. */
export function weekday(day: string): number {
  return new Date(dayNumber(day) * DAY_MS).getUTCDay();
}

export function addDays(day: string, count: number): string {
  if (!Number.isInteger(count)) {
    throw new RangeError("Days must be integers");
  }
  return new Date((dayNumber(day) + count) * DAY_MS).toISOString().slice(0, 10);
}

/** Monday through Sunday, in Buffalo. This is the displayed operating convention. */
export function weekStart(day: string): string {
  return addDays(day, -((weekday(day) + 6) % 7));
}

export function calendarDay(now: Date): string {
  if (!Number.isFinite(now.getTime())) {
    throw new RangeError("Invalid clock");
  }
  return todayIso(now);
}

/** Minutes past midnight on the Buffalo wall clock. */
export function localWallMinutes(date: Date): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: BUFFALO_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const value = (type: string) =>
    Number(parts.find((part) => part.type === type)?.value ?? "0");
  return value("hour") * 60 + value("minute");
}

export type ClockStyle = "6:00 PM" | "6 PM" | "6:00 pm" | "6 pm";

/** Minutes past midnight, said the way `style` says six in the evening. */
export function formatClock(minutes: number, style: ClockStyle): string {
  const hour = Math.floor(minutes / 60) % 24;
  const minute = minutes % 60;
  const half = hour < 12 ? "am" : "pm";
  const past =
    minute || style.includes(":") ? `:${String(minute).padStart(2, "0")}` : "";
  return `${hour % 12 || 12}${past} ${style.endsWith("PM") ? half.toUpperCase() : half}`;
}

/** Minutes past midnight in "18:30" or "2026-10-24T18:30:00". */
export function minutesIn(time: string): number {
  const [, hour = "0", minute = "0"] =
    /(?:^|T)(\d{1,2}):(\d{2})/u.exec(time) ?? [];
  return Number(hour) * 60 + Number(minute);
}

/** Epoch ms for a wall-clock time on `date` in Buffalo, DST included. */
export function buffaloEpoch(date: string, time: string) {
  const asUtc = Date.parse(`${date}T${time}:00Z`);
  const zone = new Intl.DateTimeFormat("en-US", {
    timeZone: BUFFALO_TIME_ZONE,
    timeZoneName: "shortOffset",
  })
    .formatToParts(asUtc)
    .find(({ type }) => type === "timeZoneName")?.value;
  const [, offsetHours = "0", offsetMinutes = "0"] =
    /GMT([+-]\d+)(?::(\d+))?/.exec(zone ?? "") ?? [];
  const offset =
    Number(offsetHours) * 60 +
    Math.sign(Number(offsetHours)) * Number(offsetMinutes);
  return asUtc - offset * 60_000;
}

export function sourceCalendarDate(iso: string): string | null {
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    return iso;
  }
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : todayIso(date);
}

export function thanksgivingDay(year: number): string {
  const first = new Date(Date.UTC(year, 10, 1)).getUTCDay();
  const firstThursday = 1 + ((4 - first + 7) % 7);
  return `${year}-11-${String(firstThursday + 21).padStart(2, "0")}`;
}
