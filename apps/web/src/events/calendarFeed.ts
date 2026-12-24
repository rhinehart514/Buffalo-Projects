import type { EventSourceRecord } from "./schema";

import {
  eventOccurrenceDates,
  type LocalEventTiming,
} from "@/events/eventTiming";
import { calendarOccurrenceTiming } from "@/events/occurrence";
import { eventPath } from "@/lib/pagePaths";
import { PUBLIC_SITE_URL } from "@/lib/siteOrigin";
import {
  buildCalendar,
  icsAllDay,
  icsAt,
  icsStamp,
  icsText,
} from "@/time/calendar";

type CalendarRecord = Pick<
  EventSourceRecord,
  "id" | "name" | "dateOrCadence" | "host" | "venue" | "sourceUrl" | "startDate"
> & { timing?: LocalEventTiming | null; occurrenceDates?: string[] };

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
      ? icsAllDay(timing.startDate, timing.endDate)
      : [
          icsAt("DTSTART", timing.startDate, timing.startMinutes),
          icsAt("DTEND", timing.endDate, timing.endMinutes),
        ];
  return [
    `UID:${room.id}-${date}@buffaloprojects.com`,
    `DTSTAMP:${stamp}`,
    ...dates,
    `SUMMARY:${icsText(room.name)}`,
    // The organizer's link stays the event's URL; the description names us,
    // so a calendar copied anywhere still says where it came from.
    `DESCRIPTION:${icsText(`Hosted by ${room.host}\nSource: ${room.sourceUrl}\nListed on Buffalo Projects: ${PUBLIC_SITE_URL}${eventPath(room.id)}`)}`,
    `LOCATION:${icsText(room.venue)}`,
    `URL:${room.sourceUrl}`,
    "TRANSP:TRANSPARENT",
  ];
}

export function buildCalendarFeed(
  rooms: readonly CalendarRecord[],
  today: string,
  generatedAt: string,
  calendarName = "Events in Buffalo",
): string {
  const stamp = icsStamp(generatedAt);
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

  return buildCalendar({
    product: "Events",
    name: `${calendarName} (Buffalo Projects)`,
    events: upcoming
      .map(({ room, date }) => eventLines(room, date, stamp))
      .filter((lines) => lines.length > 0),
  });
}
