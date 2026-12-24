import {
  todayIso as localDate,
  localWallMinutes,
  localTimeLabel,
} from "@/time/buffaloDate";
import { DAY_MS } from "@/time/duration";

/**
 * True when an end on a later calendar day is a separate day of the event,
 * not a late night: "7 PM to 1 AM" stays one evening, while a 48-hour game
 * jam or a 9 AM to 5 PM two-day summit is a date range.
 */
export function spansDays(
  startDate: string,
  endDate: string,
  durationMs: number,
  startMinutes: number,
  endMinutes: number,
): boolean {
  if (endDate <= startDate) {
    return false;
  }
  return durationMs >= DAY_MS || endMinutes > startMinutes;
}

/**
 * Matches the curated CSV phrasing: "2026-09-29 4:30 PM to 6:00 PM", or
 * "2026-10-23 7:00 PM to 2026-10-25 7:00 PM" when the event runs for days.
 */
export function localDateTimeRange(start: Date, end: Date | null): string {
  if (!end) {
    return `${localDate(start)} ${localTimeLabel(start)}`;
  }
  const startDate = localDate(start);
  const endDate = localDate(end);
  if (
    spansDays(
      startDate,
      endDate,
      end.getTime() - start.getTime(),
      localWallMinutes(start),
      localWallMinutes(end),
    )
  ) {
    return `${startDate} ${localTimeLabel(start)} to ${endDate} ${localTimeLabel(end)}`;
  }
  return `${startDate} ${localTimeLabel(start)} to ${localTimeLabel(end)}`;
}
