import { fundingProgramPath } from "./catalog";
import type { FundingProgram } from "./contracts";

import { PUBLIC_SITE_URL } from "@/lib/publicPages";

/** RFC 5545 text: backslash, semicolon, comma and newline escaped. */
function icsText(value: string): string {
  return value
    .replace(/\\/gu, "\\\\")
    .replace(/;/gu, "\\;")
    .replace(/,/gu, "\\,")
    .replace(/\r?\n/gu, "\\n");
}

/** Lines over 75 octets fold onto continuation lines that start with a space. */
function fold(line: string): string {
  const parts: string[] = [];
  let rest = line;
  while (rest.length > 74) {
    parts.push(rest.slice(0, 74));
    rest = rest.slice(74);
  }
  parts.push(rest);
  return parts.join("\r\n ");
}

function nextDay(day: string): string {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}

/** The one date that matters: the deadline, or the day applications open. */
function keyDate(program: FundingProgram): string | null {
  return program.status === "deadline"
    ? program.deadline
    : program.status === "upcoming"
      ? program.opensAt
      : null;
}

/** One program's all-day event, with a reminder a week before. */
function programEvent(program: FundingProgram, day: string, stamp: string) {
  const what =
    program.status === "deadline"
      ? `Apply by today: ${program.name}`
      : `Applications open: ${program.name}`;
  const page = `${PUBLIC_SITE_URL}${fundingProgramPath(program.id)}`;
  return [
    "BEGIN:VEVENT",
    `UID:funding-${program.id}-${day}@buffaloprojects.com`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${day.replace(/-/gu, "")}`,
    `DTEND;VALUE=DATE:${nextDay(day).replace(/-/gu, "")}`,
    `SUMMARY:${icsText(what)}`,
    `DESCRIPTION:${icsText(`${program.summary}\n\nRun by ${program.organizer.name}. Apply: ${program.applyUrl ?? program.sourceUrl}\nQuotes and source: ${page}`)}`,
    `URL:${program.applyUrl ?? program.sourceUrl}`,
    "TRANSP:TRANSPARENT",
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${icsText(`${what} is in a week`)}`,
    "TRIGGER:-P7D",
    "END:VALARM",
    "END:VEVENT",
  ];
}

function calendar(name: string | null, events: string[][]): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Buffalo Projects//Funding//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    ...(name ? [`X-WR-CALNAME:${icsText(name)}`] : []),
    ...events.flat(),
    "END:VCALENDAR",
  ];
  return `${lines.map(fold).join("\r\n")}\r\n`;
}

function stampOf(now: Date): string {
  return now.toISOString().replace(/[-:]/gu, "").replace(/\.\d+/u, "");
}

/**
 * The one date a founder needs in their calendar: the deadline, or the day
 * applications open. All day, with a reminder a week before. Null for a
 * rolling program, which has no date to keep.
 */
export function fundingCalendar(
  program: FundingProgram,
  now: Date = new Date(),
): string | null {
  const day = keyDate(program);
  return day
    ? calendar(null, [programEvent(program, day, stampOf(now))])
    : null;
}

/** Every open program's date in one calendar a founder subscribes to once. */
export function fundingDeadlinesCalendar(
  programs: readonly FundingProgram[],
  now: Date = new Date(),
): string {
  const stamp = stampOf(now);
  return calendar(
    "Buffalo & WNY founder funding deadlines (Buffalo Projects)",
    programs.flatMap((program) => {
      const day = keyDate(program);
      return day ? [programEvent(program, day, stamp)] : [];
    }),
  );
}
