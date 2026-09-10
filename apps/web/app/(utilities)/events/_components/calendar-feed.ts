import type { EventSourceRecord } from "@/data/buffalo-events";
import type { LocalEventTiming } from "@/events/eventTiming";

type CalendarRecord = Pick<
  EventSourceRecord,
  "id" | "name" | "dateOrCadence" | "host" | "venue" | "sourceUrl" | "startDate"
> & { timing?: LocalEventTiming | null };

const CALENDAR_TIME_ZONE = "America/New_York";

function feedTimestamp(generatedAt: string): string {
  const timestamp = new Date(generatedAt);
  if (Number.isNaN(timestamp.getTime())) {
    throw new Error("Calendar feed requires a valid generatedAt timestamp");
  }
  return timestamp
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");
}

function escapeText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

function foldLine(line: string): string[] {
  const encoder = new TextEncoder();
  const folded: string[] = [];
  let current = "";

  for (const character of line) {
    const candidate = `${current}${character}`;
    if (encoder.encode(candidate).length <= 75) {
      current = candidate;
      continue;
    }
    folded.push(current);
    current = ` ${character}`;
  }

  folded.push(current);
  return folded;
}

function compactDate(isoDate: string): string {
  return isoDate.replaceAll("-", "");
}

function addDays(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function localDateTime(isoDate: string, hour: number, minute: number): string {
  return `${compactDate(isoDate)}T${String(hour).padStart(2, "0")}${String(
    minute,
  ).padStart(2, "0")}00`;
}

function timeParts(hourText: string, minuteText: string, meridiem: string) {
  const hour =
    (Number(hourText) % 12) + (meridiem.toUpperCase() === "PM" ? 12 : 0);
  return { hour, minute: Number(minuteText || "0") };
}

function calendarDates(room: CalendarRecord): string[] {
  return [...room.dateOrCadence.matchAll(/\b\d{4}-\d{2}-\d{2}\b/g)].map(
    ([date]) => date,
  );
}

function calendarTiming(room: CalendarRecord): string[] | null {
  const [startDate, endDateFromText] = calendarDates(room);
  if (!startDate) {
    return null;
  }

  const datedTimeRangeMatch = room.dateOrCadence.match(
    /\b(\d{4}-\d{2}-\d{2})\s+(\d{1,2})(?::(\d{2}))?\s*(AM|PM)\s+to\s+(\d{4}-\d{2}-\d{2})\s+(\d{1,2})(?::(\d{2}))?\s*(AM|PM)\b/i,
  );
  if (datedTimeRangeMatch) {
    const [
      ,
      datedStart = startDate,
      startHour = "0",
      startMinute = "0",
      startMeridiem = "AM",
      datedEnd = endDateFromText ?? startDate,
      endHour = "0",
      endMinute = "0",
      endMeridiem = "AM",
    ] = datedTimeRangeMatch;
    const start = timeParts(startHour, startMinute, startMeridiem);
    const end = timeParts(endHour, endMinute, endMeridiem);

    return [
      `DTSTART;TZID=${CALENDAR_TIME_ZONE}:${localDateTime(
        datedStart,
        start.hour,
        start.minute,
      )}`,
      `DTEND;TZID=${CALENDAR_TIME_ZONE}:${localDateTime(
        datedEnd,
        end.hour,
        end.minute,
      )}`,
    ];
  }

  const timeMatch = room.dateOrCadence.match(
    /\b(\d{1,2})(?::(\d{2}))?\s*(AM|PM)(?:\s+to\s+(\d{1,2})(?::(\d{2}))?\s*(AM|PM))?/i,
  );
  if (!timeMatch) {
    const endDate = addDays(endDateFromText ?? startDate, 1);
    return [
      `DTSTART;VALUE=DATE:${compactDate(startDate)}`,
      `DTEND;VALUE=DATE:${compactDate(endDate)}`,
    ];
  }

  const [, startHour = "0", startMinute = "0", startMeridiem = "AM"] =
    timeMatch;
  const start = timeParts(startHour, startMinute, startMeridiem);
  const end = timeMatch[4]
    ? timeParts(timeMatch[4], timeMatch[5] ?? "0", timeMatch[6] ?? "AM")
    : null;
  let endDate = endDateFromText ?? startDate;
  let endHour = end?.hour ?? start.hour + 1;
  const endMinute = end?.minute ?? start.minute;

  if (endHour >= 24) {
    endDate = addDays(endDate, 1);
    endHour %= 24;
  } else if (
    endDate === startDate &&
    (endHour < start.hour ||
      (endHour === start.hour && endMinute <= start.minute))
  ) {
    endDate = addDays(endDate, 1);
  }

  return [
    `DTSTART;TZID=${CALENDAR_TIME_ZONE}:${localDateTime(
      startDate,
      start.hour,
      start.minute,
    )}`,
    `DTEND;TZID=${CALENDAR_TIME_ZONE}:${localDateTime(
      endDate,
      endHour,
      endMinute,
    )}`,
  ];
}

function eventLines(room: CalendarRecord, stamp: string): string[] {
  const authored = room.timing;
  const timing =
    authored && authored.startMinutes !== null && authored.endMinutes !== null
      ? [
          `DTSTART;TZID=${CALENDAR_TIME_ZONE}:${localDateTime(authored.startDate, Math.floor(authored.startMinutes / 60), authored.startMinutes % 60)}`,
          `DTEND;TZID=${CALENDAR_TIME_ZONE}:${localDateTime(authored.endDate, Math.floor(authored.endMinutes / 60), authored.endMinutes % 60)}`,
        ]
      : calendarTiming(room);
  if (!timing) {
    return [];
  }

  return [
    "BEGIN:VEVENT",
    `UID:${room.id}@buffaloprojects.com`,
    `DTSTAMP:${stamp}`,
    ...timing,
    `SUMMARY:${escapeText(room.name)}`,
    `DESCRIPTION:${escapeText(`Hosted by ${room.host}\nSource: ${room.sourceUrl}`)}`,
    `LOCATION:${escapeText(room.venue)}`,
    `URL:${room.sourceUrl}`,
    "TRANSP:TRANSPARENT",
    "END:VEVENT",
  ];
}

export function buildCalendarFeed(
  rooms: readonly CalendarRecord[],
  today: string,
  generatedAt: string,
): string {
  const stamp = feedTimestamp(generatedAt);
  const upcoming = rooms
    .filter((room): room is CalendarRecord & { startDate: string } =>
      Boolean(room.startDate && room.startDate >= today),
    )
    .sort(
      (a, b) =>
        a.startDate.localeCompare(b.startDate) || a.name.localeCompare(b.name),
    );

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Events in Buffalo//Calendar//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:Events in Buffalo",
    `X-WR-TIMEZONE:${CALENDAR_TIME_ZONE}`,
    "BEGIN:VTIMEZONE",
    `TZID:${CALENDAR_TIME_ZONE}`,
    `X-LIC-LOCATION:${CALENDAR_TIME_ZONE}`,
    "BEGIN:DAYLIGHT",
    "TZOFFSETFROM:-0500",
    "TZOFFSETTO:-0400",
    "TZNAME:EDT",
    "DTSTART:19700308T020000",
    "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU",
    "END:DAYLIGHT",
    "BEGIN:STANDARD",
    "TZOFFSETFROM:-0400",
    "TZOFFSETTO:-0500",
    "TZNAME:EST",
    "DTSTART:19701101T020000",
    "RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU",
    "END:STANDARD",
    "END:VTIMEZONE",
    ...upcoming.flatMap((room) => eventLines(room, stamp)),
    "END:VCALENDAR",
  ];

  return `${lines.flatMap(foldLine).join("\r\n")}\r\n`;
}
