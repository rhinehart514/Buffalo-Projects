import { OPENING_NIGHT } from "./openingNight";
import { WEEKLY_COHORT_NIGHT } from "./weeklyNight";

import { PUBLIC_SITE_URL as SITE_URL } from "@/lib/publicPages";
import {
  buffaloTimeZone,
  icsDateTime,
  escapeCalendarText,
} from "@/time/calendar";

/** One dated event for the opening, separate from the weekly series. */
export function buildOpeningNightCalendar() {
  const { date, startTime, endTime, timeZone } = OPENING_NIGHT;
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Buffalo Projects//Opening Night//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    ...buffaloTimeZone(timeZone),
    "BEGIN:VEVENT",
    "UID:opening-night-2026-10-13@buffaloprojects.com",
    "DTSTAMP:20261006T000000Z",
    `DTSTART;TZID=${timeZone}:${icsDateTime(date, startTime)}`,
    `DTEND;TZID=${timeZone}:${icsDateTime(date, endTime)}`,
    "SUMMARY:Buffalo Projects Opening Night",
    `LOCATION:${escapeCalendarText(WEEKLY_COHORT_NIGHT.address)}`,
    "DESCRIPTION:Come celebrate the opening. See what we’ve shipped\\, meet the people behind it\\, and stay for the conversation. Free. Nothing to prepare.",
    `URL:${SITE_URL}${OPENING_NIGHT.detailPath}`,
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}
