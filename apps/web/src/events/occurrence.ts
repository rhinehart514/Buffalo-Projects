import {
  eventDateRange,
  eventOccurrenceDates,
  parseLocalEventTiming,
  type LocalEventTiming,
} from "./eventTiming";

import { addDays, dayNumber } from "@/time/buffaloDate";

export interface EventOccurrence {
  readonly dates: readonly string[];
  readonly rangeEndDate: string | null;
}

type OccurrenceRecord = { dateOrCadence: string };
const decoded = new WeakMap<
  OccurrenceRecord,
  {
    occurrence: EventOccurrence;
    calendarTiming: LocalEventTiming | null;
    fixedRange: boolean;
  }
>();

/** Legacy wire records keep display wording; decode it once per record. */
export function eventOccurrence(record: OccurrenceRecord): EventOccurrence {
  const cached = decoded.get(record);
  if (cached) {
    return cached.occurrence;
  }
  const dates = eventOccurrenceDates(record.dateOrCadence);
  const range = eventDateRange(record.dateOrCadence);
  const calendarTiming = parseLocalEventTiming(
    record.dateOrCadence,
    dates[0] ?? null,
  );
  const occurrence: EventOccurrence = {
    dates,
    rangeEndDate: range?.endDate ?? null,
  };
  decoded.set(record, {
    occurrence,
    calendarTiming,
    fixedRange: range !== null,
  });
  return occurrence;
}

export function nextOccurrenceDate(
  dates: readonly string[],
  rangeEndDate: string | null,
  today: string,
): string | null {
  return (
    dates.find(
      (date) =>
        date >= today || (rangeEndDate !== null && rangeEndDate >= today),
    ) ?? null
  );
}

export function occurrenceIsUpcoming(
  occurrence: Pick<EventOccurrence, "dates" | "rangeEndDate">,
  today: string,
): boolean {
  return (
    nextOccurrenceDate(occurrence.dates, occurrence.rangeEndDate, today) !==
    null
  );
}

/** Export policy supplies the existing one-hour duration without declaring a source fact. */
export function calendarOccurrenceTiming(
  record: OccurrenceRecord,
  date: string | null,
): LocalEventTiming | null {
  eventOccurrence(record);
  const cached = decoded.get(record)!;
  const timing = cached.calendarTiming;
  if (!date || date === timing?.startDate) {
    return timing;
  }
  if (!timing || cached.fixedRange) {
    return parseLocalEventTiming(record.dateOrCadence, date);
  }
  return {
    ...timing,
    startDate: date,
    endDate: addDays(
      date,
      dayNumber(timing.endDate) - dayNumber(timing.startDate),
    ),
  };
}
