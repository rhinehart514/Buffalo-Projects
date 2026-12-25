import { WEEKLY_COHORT_NIGHT, skippedCohortNights } from "./weeklyNight";

import { PUBLIC_SITE_URL } from "@/lib/siteOrigin";
import { minutesIn } from "@/time/buffaloDate";
import { buildCalendar, icsAt, icsText } from "@/time/calendar";

/** Cancellations are written this far ahead, so subscribers see each gap. */
const CANCELLED_THROUGH = "2029-12-31";

/** One recurring event for the weekly cohort night. */
export function buildWeeklyNightCalendar() {
  const night = WEEKLY_COHORT_NIGHT;
  const start = minutesIn(night.startTime);
  return buildCalendar({
    product: "Cohorts",
    events: [
      [
        "UID:cohorts-weekly-night-2026@buffaloprojects.com",
        "DTSTAMP:20261102T000000Z",
        icsAt("DTSTART", night.firstNight, start),
        icsAt("DTEND", night.firstNight, minutesIn(night.endTime)),
        `RRULE:FREQ=WEEKLY;BYDAY=${night.recurrenceDay}`,
        ...skippedCohortNights(CANCELLED_THROUGH).map((date) =>
          icsAt("EXDATE", date, start),
        ),
        "SUMMARY:Buffalo Projects Tuesday Night",
        `LOCATION:${icsText(night.address)}`,
        `DESCRIPTION:${icsText(night.calendarDescription)}`,
        `URL:${PUBLIC_SITE_URL}${night.path}`,
      ],
    ],
  });
}
