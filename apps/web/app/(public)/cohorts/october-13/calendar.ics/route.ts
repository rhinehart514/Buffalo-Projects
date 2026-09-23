import {
  WEEKLY_COHORT_NIGHT,
  skippedCohortNights,
} from "@/incubator/weeklyNight";

const SITE_URL = "https://buffaloprojects.com";

function icsDateTime(date: string, time: string) {
  return `${date.replaceAll("-", "")}T${time.replace(":", "")}00`;
}

/** One recurring event for the weekly cohort night. */
export function buildWeeklyNightCalendar() {
  const { firstNight, startTime, endTime, timeZone } = WEEKLY_COHORT_NIGHT;
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Buffalo Projects//Cohorts//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VTIMEZONE",
    `TZID:${timeZone}`,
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
    "BEGIN:VEVENT",
    "UID:cohorts-weekly-night-2026@buffaloprojects.com",
    "DTSTAMP:20260923T000000Z",
    `DTSTART;TZID=${timeZone}:${icsDateTime(firstNight, startTime)}`,
    `DTEND;TZID=${timeZone}:${icsDateTime(firstNight, endTime)}`,
    "RRULE:FREQ=WEEKLY;BYDAY=TU",
    // Holiday weeks are skipped; list three years of them as exceptions.
    ...skippedCohortNights("2029-12-31").map(
      (date) => `EXDATE;TZID=${timeZone}:${icsDateTime(date, startTime)}`,
    ),
    "SUMMARY:Buffalo Projects Cohorts",
    "LOCATION:469 Franklin Street\\, Buffalo\\, NY",
    "DESCRIPTION:Every Tuesday\\, come build. Startup people and business leaders in one room. Free.",
    `URL:${SITE_URL}${WEEKLY_COHORT_NIGHT.path}`,
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}

export function GET() {
  return new Response(buildWeeklyNightCalendar(), {
    headers: {
      "Cache-Control": "public, max-age=3600",
      "Content-Disposition":
        'attachment; filename="buffalo-projects-cohorts.ics"',
      "Content-Type": "text/calendar; charset=utf-8",
    },
  });
}
