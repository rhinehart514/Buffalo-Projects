import type { EventSourceRecord } from "@/data/buffalo-events";
import {
  eventOccurrenceDates,
  parseLocalEventTiming,
  type LocalEventTiming,
} from "@/events/eventTiming";

type CalendarRecord = Pick<
  EventSourceRecord,
  "id" | "name" | "dateOrCadence" | "host" | "venue" | "sourceUrl" | "startDate"
> & { timing?: LocalEventTiming | null; occurrenceDates?: string[] };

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

function eventLines(
  room: CalendarRecord,
  date: string,
  stamp: string,
): string[] {
  const timing =
    room.timing?.startDate === date
      ? room.timing
      : parseLocalEventTiming(room.dateOrCadence, date);
  if (!timing) {
    return [];
  }
  const dates =
    timing.startMinutes === null || timing.endMinutes === null
      ? [
          `DTSTART;VALUE=DATE:${compactDate(timing.startDate)}`,
          `DTEND;VALUE=DATE:${compactDate(addDays(timing.endDate, 1))}`,
        ]
      : [
          `DTSTART;TZID=${CALENDAR_TIME_ZONE}:${localDateTime(timing.startDate, Math.floor(timing.startMinutes / 60), timing.startMinutes % 60)}`,
          `DTEND;TZID=${CALENDAR_TIME_ZONE}:${localDateTime(timing.endDate, Math.floor(timing.endMinutes / 60), timing.endMinutes % 60)}`,
        ];
  return [
    "BEGIN:VEVENT",
    `UID:${room.id}-${date}@buffaloprojects.com`,
    `DTSTAMP:${stamp}`,
    ...dates,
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
  calendarName = "Events in Buffalo",
): string {
  const stamp = feedTimestamp(generatedAt);
  const upcoming = rooms
    .flatMap((room) =>
      (room.occurrenceDates ?? eventOccurrenceDates(room.dateOrCadence))
        .filter((date) => {
          const timing = parseLocalEventTiming(room.dateOrCadence, date);
          return date >= today || Boolean(timing && timing.endDate >= today);
        })
        .map((date) => ({ room, date })),
    )
    .sort(
      (a, b) =>
        a.date.localeCompare(b.date) || a.room.name.localeCompare(b.room.name),
    );

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Events in Buffalo//Calendar//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeText(calendarName)}`,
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
    ...upcoming.flatMap(({ room, date }) => eventLines(room, date, stamp)),
    "END:VCALENDAR",
  ];

  return `${lines.flatMap(foldLine).join("\r\n")}\r\n`;
}
