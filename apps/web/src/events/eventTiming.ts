import { addDays, BUFFALO_TIME_ZONE } from "@/time/buffaloDate";
export interface LocalEventTiming {
  startDate: string;
  endDate: string;
  startMinutes: number | null;
  endMinutes: number | null;
}

export function eventDateRange(
  value: string,
): { startDate: string; endDate: string } | null {
  const match =
    /\b(\d{4}-\d{2}-\d{2})(?:\s+\d{1,2}(?::\d{2})?\s*(?:AM|PM))?\s+to\s+(\d{4}-\d{2}-\d{2})\b/i.exec(
      value,
    );
  return match ? { startDate: match[1]!, endDate: match[2]! } : null;
}

export function eventOccurrenceDates(value: string): string[] {
  const range = eventDateRange(value);
  if (range) {
    return [range.startDate];
  }
  return [
    ...new Set(
      [...value.matchAll(/\b\d{4}-\d{2}-\d{2}\b/g)].map(([date]) => date),
    ),
  ].sort();
}

const DATED_TIME_RANGE =
  /\b(\d{4}-\d{2}-\d{2})\s+(\d{1,2})(?::(\d{2}))?\s*(AM|PM)\s+to\s+(\d{4}-\d{2}-\d{2})\s+(\d{1,2})(?::(\d{2}))?\s*(AM|PM)\b/i;
const TIME_RANGE =
  /\b(\d{1,2})(?::(\d{2}))?\s*(AM|PM)(?:\s+to\s+(\d{1,2})(?::(\d{2}))?\s*(AM|PM))?/i;

/**
 * Whether the host published an end time. Without one, parseLocalEventTiming
 * assumes an hour, which is fine for a calendar but not a stated fact.
 */
export function statesEndTime(dateOrCadence: string): boolean {
  return (
    DATED_TIME_RANGE.test(dateOrCadence) ||
    Boolean(TIME_RANGE.exec(dateOrCadence)?.[4])
  );
}

function timeParts(
  hourText: string,
  minuteText: string | undefined,
  meridiem: string,
): number {
  const hour =
    (Number(hourText) % 12) + (meridiem.toUpperCase() === "PM" ? 12 : 0);
  return hour * 60 + Number(minuteText ?? "0");
}

/**
 * Extracts the Buffalo-local wall clock published by an event host. The raw
 * source text remains the display fallback when no dated time can be parsed.
 */
export function parseLocalEventTiming(
  dateOrCadence: string,
  upcomingDate: string | null,
): LocalEventTiming | null {
  const publishedDates = eventOccurrenceDates(dateOrCadence);
  const range = eventDateRange(dateOrCadence);
  const startDate = upcomingDate ?? publishedDates[0] ?? null;
  if (!startDate) {
    return null;
  }

  const datedRange = dateOrCadence.match(DATED_TIME_RANGE);
  if (datedRange) {
    const [
      ,
      datedStart = startDate,
      startHour = "0",
      startMinute,
      startMeridiem = "AM",
      datedEnd = datedStart,
      endHour = "0",
      endMinute,
      endMeridiem = "AM",
    ] = datedRange;
    return {
      startDate: datedStart,
      endDate: datedEnd,
      startMinutes: timeParts(startHour, startMinute, startMeridiem),
      endMinutes: timeParts(endHour, endMinute, endMeridiem),
    };
  }

  const timeRange = dateOrCadence.match(TIME_RANGE);
  if (!timeRange) {
    return {
      startDate,
      endDate: range?.startDate === startDate ? range.endDate : startDate,
      startMinutes: null,
      endMinutes: null,
    };
  }

  const [
    ,
    startHour = "0",
    startMinute,
    startMeridiem = "AM",
    endHour,
    endMinute,
    endMeridiem,
  ] = timeRange;
  const startMinutes = timeParts(startHour, startMinute, startMeridiem);
  const endMinutes = endHour
    ? timeParts(endHour, endMinute, endMeridiem ?? startMeridiem)
    : startMinutes + 60;
  let endDate = range?.startDate === startDate ? range.endDate : startDate;
  if (endDate === startDate && endMinutes <= startMinutes) {
    endDate = addDays(endDate, 1);
  }

  return { startDate, endDate, startMinutes, endMinutes };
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
  const statedEnd = statesEndTime(dateOrCadence);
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
