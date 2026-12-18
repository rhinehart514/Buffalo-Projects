import type { EventSourceRecord } from "./schema";

import {
  eventOccurrenceDates,
  type LocalEventTiming,
} from "@/events/eventTiming";
import { calendarOccurrenceTiming } from "@/events/occurrence";
import { PUBLIC_SITE_URL } from "@/lib/publicPages";
import {
  BUFFALO_TIME_ZONE as CALENDAR_TIME_ZONE,
  addDays,
} from "@/time/buffaloDate";
import {
  buffaloTimeZone,
  escapeCalendarText as escapeText,
  foldCalendarLine as foldLine,
} from "@/time/calendar";

type CalendarRecord = Pick<
  EventSourceRecord,
  "id" | "name" | "dateOrCadence" | "host" | "venue" | "sourceUrl" | "startDate"
> & { timing?: LocalEventTiming | null; occurrenceDates?: string[] };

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

function compactDate(isoDate: string): string {
  return isoDate.replaceAll("-", "");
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
      : calendarOccurrenceTiming(room, date);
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
    // The organizer's link stays the event's URL; the description names us,
    // so a calendar copied anywhere still says where it came from.
    `DESCRIPTION:${escapeText(`Hosted by ${room.host}\nSource: ${room.sourceUrl}\nListed on Buffalo Projects: ${PUBLIC_SITE_URL}/events/${room.id}`)}`,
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
          const timing = calendarOccurrenceTiming(room, date);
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
    "PRODID:-//Buffalo Projects//Events//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeText(`${calendarName} (Buffalo Projects)`)}`,
    `X-WR-TIMEZONE:${CALENDAR_TIME_ZONE}`,
    ...buffaloTimeZone(CALENDAR_TIME_ZONE, true),
    ...upcoming.flatMap(({ room, date }) => eventLines(room, date, stamp)),
    "END:VCALENDAR",
  ];

  return `${lines.flatMap(foldLine).join("\r\n")}\r\n`;
}
