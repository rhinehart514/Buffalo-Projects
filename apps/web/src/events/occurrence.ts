import {
  type EventSchedule,
  type LocalEventTiming,
  readEventSchedule,
  scheduleTiming,
} from "./eventTiming";

export interface EventOccurrence {
  readonly dates: readonly string[];
  readonly rangeEndDate: string | null;
}

type OccurrenceRecord = { dateOrCadence: string };
const schedules = new WeakMap<OccurrenceRecord, EventSchedule>();

/** What a record's words state, read once per record. */
export function eventSchedule(record: OccurrenceRecord): EventSchedule {
  const known = schedules.get(record);
  if (known) {
    return known;
  }
  const schedule = readEventSchedule(record.dateOrCadence);
  schedules.set(record, schedule);
  return schedule;
}

export function eventOccurrence(record: OccurrenceRecord): EventOccurrence {
  const { dates, lastDate } = eventSchedule(record);
  return { dates, rangeEndDate: lastDate };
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

/** The occurrence on `date`; a calendar gets an hour where no end was stated. */
export function calendarOccurrenceTiming(
  record: OccurrenceRecord,
  date: string | null,
): LocalEventTiming | null {
  return scheduleTiming(eventSchedule(record), date);
}

/** A dated row whose occurrence (or range) is today or later. */
export function recordIsUpcoming(
  record: OccurrenceRecord,
  today: string,
): boolean {
  return occurrenceIsUpcoming(eventOccurrence(record), today);
}
