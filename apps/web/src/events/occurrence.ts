import {
  eventDateRange,
  eventOccurrenceDates,
  parseLocalEventTiming,
  statesEndTime,
  type LocalEventTiming,
} from "./eventTiming";

import {
  addDays,
  dayNumber,
  todayIso,
  localWallMinutes,
} from "@/time/buffaloDate";

export interface EventOccurrence {
  readonly dates: readonly string[];
  readonly rangeEndDate: string | null;
  readonly statedTiming: LocalEventTiming | null;
  readonly recurrence: boolean;
  readonly recurrenceEvidence?: string;
}

type OccurrenceRecord = { dateOrCadence: string; isRecurring?: boolean };
const decoded = new WeakMap<
  OccurrenceRecord,
  {
    occurrence: EventOccurrence;
    calendarTiming: LocalEventTiming | null | undefined;
    fixedRange: boolean;
  }
>();

export interface EventWallTime {
  date: string;
  time: string | null;
}

export function eventWallTime(date: Date): EventWallTime {
  const minutes = localWallMinutes(date);
  return {
    date: todayIso(date),
    time: `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`,
  };
}

const wallMinutes = (value: string | null) => {
  if (value === null) {
    return null;
  }
  const [hour = 0, minute = 0] = value.split(":").map(Number);
  return hour * 60 + minute;
};

/** Adapters seed source facts before display text is serialized into the legacy artifact. */
export function rememberEventOccurrence(
  record: OccurrenceRecord,
  value: EventOccurrence,
): void {
  decoded.set(record, {
    occurrence: value,
    calendarTiming: undefined,
    fixedRange: value.rangeEndDate !== null,
  });
}

export function occurrenceFromWallTimes(
  start: EventWallTime,
  end: EventWallTime | null,
  options: {
    rangeEndDate: string | null;
    recurrence?: boolean;
    recurrenceEvidence?: string;
    inferOvernight?: boolean;
  },
): EventOccurrence {
  const startMinutes = wallMinutes(start.time);
  const endMinutes = wallMinutes(end?.time ?? null);
  let endDate = end?.date ?? start.date;
  if (
    options.inferOvernight &&
    end &&
    startMinutes !== null &&
    endMinutes !== null &&
    endDate === start.date &&
    endMinutes <= startMinutes
  ) {
    endDate = addDays(endDate, 1);
  }
  const value: EventOccurrence = {
    dates: [start.date],
    rangeEndDate: options.rangeEndDate,
    statedTiming: { startDate: start.date, endDate, startMinutes, endMinutes },
    recurrence: options.recurrence ?? false,
  };
  if (options.recurrenceEvidence !== undefined) {
    return { ...value, recurrenceEvidence: options.recurrenceEvidence };
  }
  return value;
}

/** Legacy wire records keep display wording; adapters decode their domain value once. */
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
  const statedTiming =
    calendarTiming && !statesEndTime(record.dateOrCadence)
      ? {
          ...calendarTiming,
          endDate: range?.endDate ?? calendarTiming.startDate,
          endMinutes: null,
        }
      : calendarTiming;
  const occurrence: EventOccurrence = {
    dates,
    rangeEndDate: range?.endDate ?? null,
    statedTiming,
    recurrence: record.isRecurring ?? false,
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
  cached.calendarTiming ??= parseLocalEventTiming(
    record.dateOrCadence,
    cached.occurrence.dates[0] ?? null,
  );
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
