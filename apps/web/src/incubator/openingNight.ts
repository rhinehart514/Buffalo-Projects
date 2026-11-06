import { formatDate, monthDay } from "./night";
import { WEEKLY_COHORT_NIGHT } from "./weeklyNight";

import { todayIso } from "@/time/buffaloDate";
import { buffaloEpoch } from "@/time/buffaloDate";

const EVENT_ID = "buffalo-projects-opening-20261013";

/**
 * The October 13 opening as one public event: a celebration people can walk
 * into, not a work session they prepare for. The record itself lives in the
 * curated events directory, so the Map, `/events`, and the public MCP all
 * read the same row; these facts only drive its first-party presentation.
 */
export const OPENING_NIGHT = {
  eventId: EVENT_ID,
  mapItemId: `event:${EVENT_ID}`,
  date: "2026-10-13",
  startTime: WEEKLY_COHORT_NIGHT.startTime,
  endTime: WEEKLY_COHORT_NIGHT.endTime,
  hours: WEEKLY_COHORT_NIGHT.hours,
  timeZone: WEEKLY_COHORT_NIGHT.timeZone,
  address: WEEKLY_COHORT_NIGHT.address,
  cost: WEEKLY_COHORT_NIGHT.cost,
  title: "Opening night at 469 Franklin",
  summary:
    "Come celebrate the opening. See what we’ve shipped, meet the people behind it, and stay for the conversation. Nothing to prepare.",
  detailPath: `/events/${EVENT_ID}`,
  calendarPath: "/cohorts/october-13/opening-night.ics",
} as const;

export type OpeningNightPhase = "ahead" | "today" | "open";

/** Where the opening stands at `now`; null once the doors close. */
export function openingNightPhase(now = Date.now()): OpeningNightPhase | null {
  const { date, startTime, endTime } = OPENING_NIGHT;
  if (now >= buffaloEpoch(date, endTime)) {
    return null;
  }
  if (todayIso(new Date(now)) !== date) {
    return "ahead";
  }
  return now >= buffaloEpoch(date, startTime) ? "open" : "today";
}

/** "In 7 days", "Tomorrow", "Tonight", or "Happening now". */
export function openingNightCountdown(
  phase: OpeningNightPhase,
  now = Date.now(),
): string {
  if (phase === "open") {
    return "Happening now";
  }
  if (phase === "today") {
    return "Tonight";
  }
  const days = Math.round(
    (Date.parse(`${OPENING_NIGHT.date}T12:00:00Z`) -
      Date.parse(`${todayIso(new Date(now))}T12:00:00Z`)) /
      86_400_000,
  );
  return days === 1 ? "Tomorrow" : `In ${days} days`;
}

/** "Tue, Oct 13 · 6–9 pm" */
export const openingNightWhen = `${formatDate(OPENING_NIGHT.date, {
  weekday: "short",
})}, ${monthDay(OPENING_NIGHT.date)} · ${OPENING_NIGHT.hours}`;
