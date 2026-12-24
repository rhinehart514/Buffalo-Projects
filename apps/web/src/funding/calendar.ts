import { fundingProgramPath } from "./catalog";
import type { FundingProgram } from "./contracts";

import { PUBLIC_SITE_URL } from "@/lib/publicPages";
import { icsText, icsStamp, icsAllDay, buildCalendar } from "@/time/calendar";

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
    `UID:funding-${program.id}-${day}@buffaloprojects.com`,
    `DTSTAMP:${stamp}`,
    ...icsAllDay(day),
    `SUMMARY:${icsText(what)}`,
    `DESCRIPTION:${icsText(`${program.summary}\n\nRun by ${program.organizer.name}. Apply: ${program.applyUrl ?? program.sourceUrl}\nQuotes and source: ${page}`)}`,
    `URL:${program.applyUrl ?? program.sourceUrl}`,
    "TRANSP:TRANSPARENT",
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${icsText(`${what} is in a week`)}`,
    "TRIGGER:-P7D",
    "END:VALARM",
  ];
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
    ? buildCalendar({
        product: "Funding",
        events: [programEvent(program, day, icsStamp(now))],
      })
    : null;
}

/** Every open program's date in one calendar a founder subscribes to once. */
export function fundingDeadlinesCalendar(
  programs: readonly FundingProgram[],
  now: Date = new Date(),
): string {
  const stamp = icsStamp(now);
  return buildCalendar({
    product: "Funding",
    name: "Buffalo & WNY founder funding deadlines (Buffalo Projects)",
    events: programs.flatMap((program) => {
      const day = keyDate(program);
      return day ? [programEvent(program, day, stamp)] : [];
    }),
  });
}
