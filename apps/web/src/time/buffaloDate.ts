export const BUFFALO_TIME_ZONE = "America/New_York";

const calendarDay = new Intl.DateTimeFormat("en-US", {
  timeZone: BUFFALO_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function todayIso(now = new Date()): string {
  const parts = calendarDay.formatToParts(now);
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
