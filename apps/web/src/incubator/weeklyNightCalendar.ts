import { WEEKLY_COHORT_NIGHT, skippedCohortNights } from "./weeklyNight";

import { PUBLIC_SITE_URL as SITE_URL } from "@/lib/publicPages";
import {
  buffaloTimeZone,
  icsDateTime,
  escapeCalendarText,
} from "@/time/calendar";

/** One recurring event for the weekly cohort night. */
export function buildWeeklyNightCalendar() {
  const { firstNight, startTime, endTime, timeZone } = WEEKLY_COHORT_NIGHT;
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Buffalo Projects//Cohorts//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    ...buffaloTimeZone(timeZone),
    "BEGIN:VEVENT",
    "UID:cohorts-weekly-night-2026@buffaloprojects.com",
    "DTSTAMP:20261102T000000Z",
    `DTSTART;TZID=${timeZone}:${icsDateTime(firstNight, startTime)}`,
    `DTEND;TZID=${timeZone}:${icsDateTime(firstNight, endTime)}`,
    `RRULE:FREQ=WEEKLY;BYDAY=${WEEKLY_COHORT_NIGHT.recurrenceDay}`,
    // Include three years of cancellations so subscribers see holiday and one-off gaps.
    ...skippedCohortNights("2029-12-31").map(
      (date) => `EXDATE;TZID=${timeZone}:${icsDateTime(date, startTime)}`,
    ),
    "SUMMARY:Buffalo Projects Tuesday Night",
    `LOCATION:${escapeCalendarText(WEEKLY_COHORT_NIGHT.address)}`,
    `DESCRIPTION:${escapeCalendarText(WEEKLY_COHORT_NIGHT.calendarDescription)}`,
    `URL:${SITE_URL}${WEEKLY_COHORT_NIGHT.path}`,
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}
