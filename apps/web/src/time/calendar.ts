import { addDays, BUFFALO_TIME_ZONE } from "./buffaloDate";

/** "2026-10-24" as a calendar file writes a day: 20261024. */
function icsDate(day: string): string {
  return day.replaceAll("-", "");
}

/** An instant in UTC, as DTSTAMP wants it. */
export function icsStamp(at: Date | string): string {
  const instant = new Date(at);
  if (Number.isNaN(instant.getTime())) {
    throw new Error("A calendar file needs a valid timestamp");
  }
  return instant.toISOString().replace(/[-:]/gu, "").replace(/\.\d+/u, "");
}

/** A wall-clock moment in Buffalo: `DTSTART;TZID=…:20261024T193000`. */
export function icsAt(property: string, day: string, minutes: number): string {
  const clock = [Math.floor(minutes / 60), minutes % 60]
    .map((part) => String(part).padStart(2, "0"))
    .join("");
  return `${property};TZID=${BUFFALO_TIME_ZONE}:${icsDate(day)}T${clock}00`;
}

/** Whole days, `last` included; the format's own end is the morning after. */
export function icsAllDay(first: string, last = first): string[] {
  return [
    `DTSTART;VALUE=DATE:${icsDate(first)}`,
    `DTEND;VALUE=DATE:${icsDate(addDays(last, 1))}`,
  ];
}

const BUFFALO_ZONE_RULES = [
  "BEGIN:VTIMEZONE",
  `TZID:${BUFFALO_TIME_ZONE}`,
  `X-LIC-LOCATION:${BUFFALO_TIME_ZONE}`,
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
];

export function icsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

/** RFC 5545 folds at 75 UTF-8 octets; stepping by code point keeps characters whole. */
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

/**
 * A calendar file. Callers write each event's own lines; the header, Buffalo's
 * zone and the folding are the same in every file. `name` is what a calendar
 * someone subscribes to is called.
 */
export function buildCalendar(input: {
  readonly product: string;
  readonly name?: string;
  readonly events: readonly (readonly string[])[];
}): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    `PRODID:-//Buffalo Projects//${input.product}//EN`,
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    ...(input.name
      ? [
          `X-WR-CALNAME:${icsText(input.name)}`,
          `X-WR-TIMEZONE:${BUFFALO_TIME_ZONE}`,
        ]
      : []),
    ...BUFFALO_ZONE_RULES,
    ...input.events.flatMap((event) => [
      "BEGIN:VEVENT",
      ...event,
      "END:VEVENT",
    ]),
    "END:VCALENDAR",
  ];
  return lines
    .flatMap(foldLine)
    .map((line) => `${line}\r\n`)
    .join("");
}
