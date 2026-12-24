import { readEventSchedule, scheduleTiming, spansDays } from "./eventTiming";

import { dayNumber, formatBuffaloDate, formatClock } from "@/time/buffaloDate";
import { DAY_MS } from "@/time/duration";

/** How a page says when an event is and what it costs. */

/** "Fri, Dec 11", or "Fri, Dec 11, 2027" outside today's year. */
export function eventDayLabel(date: string, today: string): string {
  return formatBuffaloDate(date, {
    weekday: "short",
    month: "short",
    year: date.slice(0, 4) === today.slice(0, 4) ? undefined : "numeric",
  });
}

/**
 * Minutes after midnight the event starts on `date`; null when the source
 * gave no time for that day, as for a run listed after its opening night.
 */
export function eventStartMinutes(
  dateOrCadence: string,
  date: string,
): number | null {
  const timing = scheduleTiming(readEventSchedule(dateOrCadence), date);
  return timing && timing.startDate >= date ? timing.startMinutes : null;
}

/** "7:30 PM" or "7 PM", for a figure; null when the source gave no time. */
export function eventStartLabel(
  dateOrCadence: string,
  date: string,
): string | null {
  const start = eventStartMinutes(dateOrCadence, date);
  return start === null ? null : formatClock(start, "6 PM");
}

/**
 * "7:00 PM to 9:00 PM", with the end only when the host stated one on the
 * same evening; null when the source gave no time.
 */
export function eventTimeLabel(
  dateOrCadence: string,
  date: string,
): string | null {
  const schedule = readEventSchedule(dateOrCadence);
  const timing = scheduleTiming(schedule, date);
  if (!timing || timing.startMinutes === null || timing.startDate < date) {
    return null;
  }
  const start = { date: timing.startDate, minutes: timing.startMinutes };
  const label = formatClock(start.minutes, "6:00 PM");
  if (schedule.endMinutes === null) {
    return label;
  }
  const end = { date: timing.endDate, minutes: schedule.endMinutes };
  const elapsedMs =
    (dayNumber(end.date) - dayNumber(start.date)) * DAY_MS +
    (end.minutes - start.minutes) * 60_000;
  return spansDays(start, end, elapsedMs)
    ? label
    : `${label} to ${formatClock(end.minutes, "6:00 PM")}`;
}

/** A schedule as published, with the date it opens on written out. */
export function eventScheduleLabel(dateOrCadence: string): string {
  const { dates, lastDate } = readEventSchedule(dateOrCadence);
  if (dates[0] && lastDate) {
    return `${formatBuffaloDate(dates[0], { weekday: "short", month: "short" })} to ${formatBuffaloDate(lastDate, { weekday: "short", month: "short" })}`;
  }
  const [, date, rest] =
    /^(\d{4}-\d{2}-\d{2})(?:\s+(.+))?$/u.exec(dateOrCadence) ?? [];
  if (!date) {
    return dateOrCadence;
  }
  const day = formatBuffaloDate(date, { weekday: "short", month: "short" });
  return rest ? `${day} · ${rest}` : day;
}

/** What the source said about cost, in a word, or null when it was silent. */
export function admissionWord(
  admission: "free" | "paid" | undefined,
): string | null {
  return admission === "free" ? "Free" : admission === "paid" ? "Paid" : null;
}
