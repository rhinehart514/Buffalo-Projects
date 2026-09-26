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
  if (range) {return [range.startDate];}
  return [
    ...new Set(
      [...value.matchAll(/\b\d{4}-\d{2}-\d{2}\b/g)].map(([date]) => date),
    ),
  ].sort();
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

function addDays(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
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

  const datedRange = dateOrCadence.match(
    /\b(\d{4}-\d{2}-\d{2})\s+(\d{1,2})(?::(\d{2}))?\s*(AM|PM)\s+to\s+(\d{4}-\d{2}-\d{2})\s+(\d{1,2})(?::(\d{2}))?\s*(AM|PM)\b/i,
  );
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

  const timeRange = dateOrCadence.match(
    /\b(\d{1,2})(?::(\d{2}))?\s*(AM|PM)(?:\s+to\s+(\d{1,2})(?::(\d{2}))?\s*(AM|PM))?/i,
  );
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
