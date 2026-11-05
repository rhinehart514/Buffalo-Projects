import {
  BUFFALO_TIME_ZONE,
  todayIso,
  thanksgivingDay,
} from "@/time/buffaloDate";
const FIRST_NIGHT = "2026-10-13";
const WEEKLY_DAY = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  timeZone: "UTC",
}).format(new Date(`${FIRST_NIGHT}T12:00:00Z`));

/** Public facts for the weekly cohort night that opens on October 13, 2026. */
export const WEEKLY_COHORT_NIGHT = {
  firstNight: FIRST_NIGHT,
  day: WEEKLY_DAY,
  recurrenceDay: WEEKLY_DAY.slice(0, 2).toUpperCase(),
  hours: "6–9 pm",
  startTime: "18:00",
  endTime: "21:00",
  timeZone: BUFFALO_TIME_ZONE,
  place: "469 Franklin",
  address: "469 Franklin Street, Buffalo, NY",
  spacePath: "/spaces/469-franklin",
  cost: "Free",
  path: "/cohorts/october-13",
  calendarDescription: `Every ${WEEKLY_DAY}, come build. Startup people and business leaders in one room. Free.`,
  calendarPath: "/cohorts/october-13/calendar.ics",
  joinPath: "/cohorts/interest",
} as const;

/** "Tuesdays, 6–9 pm" — the confirmed meeting time, for public copy. */
export const WEEKLY_MEETING_TIME = `${WEEKLY_COHORT_NIGHT.day}s, ${WEEKLY_COHORT_NIGHT.hours}`;

const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_MS = 7 * DAY_MS;

function isoDay(ms: number) {
  return new Date(ms).toISOString().slice(0, 10);
}

function utcDay(date: string) {
  return Date.parse(`${date}T00:00:00Z`);
}

/** Thanksgiving, Christmas, New Year's Day and July 4th for `year`. */
function holidays(year: number): readonly { name: string; day: number }[] {
  const thanksgiving = Date.parse(`${thanksgivingDay(year)}T00:00:00Z`);
  return [
    { name: "New Year’s", day: Date.UTC(year, 0, 1) },
    { name: "July 4th", day: Date.UTC(year, 6, 4) },
    { name: "Thanksgiving", day: thanksgiving },
    { name: "Christmas", day: Date.UTC(year, 11, 25) },
  ];
}

/** One-off Tuesdays called off outside the holiday rule, with the reason shown. */
const CANCELLED_NIGHTS = new Map<string, string>([
  ["2026-11-03", "Election Day"],
]);

/** The holiday that cancels this Tuesday's night, if its Monday–Sunday week has one. */
export function holidayWeek(tuesday: string): string | null {
  const cancelled = CANCELLED_NIGHTS.get(tuesday);
  if (cancelled) {
    return cancelled;
  }
  const monday = utcDay(tuesday) - DAY_MS;
  const sunday = monday + 6 * DAY_MS;
  const years = new Set([
    new Date(monday).getUTCFullYear(),
    new Date(sunday).getUTCFullYear(),
  ]);
  const holiday = [...years]
    .flatMap(holidays)
    .find(({ day }) => day >= monday && day <= sunday);
  return holiday?.name ?? null;
}

export function isHolidayWeek(tuesday: string): boolean {
  return holidayWeek(tuesday) !== null;
}

export interface CohortTuesday {
  readonly date: string;
  /** Set when a holiday week cancels the night. */
  readonly holiday: string | null;
}

/**
 * Tuesdays from `today` on, including skipped holiday weeks so the gap is
 * explained, until `count` open nights are listed.
 */
export function upcomingTuesdays(
  today: string,
  count: number,
): CohortTuesday[] {
  const tuesdays: CohortTuesday[] = [];
  let open = 0;
  for (
    let ms = utcDay(WEEKLY_COHORT_NIGHT.firstNight);
    open < count;
    ms += WEEK_MS
  ) {
    const date = isoDay(ms);
    if (date < today) {
      continue;
    }
    const holiday = holidayWeek(date);
    tuesdays.push({ date, holiday });
    if (!holiday) {
      open += 1;
    }
  }
  return tuesdays;
}

/** Every cohort night from the first one onward, holiday weeks removed. */
function* cohortNights(): Generator<string> {
  for (let ms = utcDay(WEEKLY_COHORT_NIGHT.firstNight); ; ms += WEEK_MS) {
    const date = isoDay(ms);
    if (!isHolidayWeek(date)) {
      yield date;
    }
  }
}

/** The next `count` cohort nights on or after `today` (YYYY-MM-DD). */
export function upcomingCohortNights(today: string, count: number): string[] {
  const upcoming: string[] = [];
  for (const date of cohortNights()) {
    if (upcoming.length >= count) {
      break;
    }
    if (date >= today) {
      upcoming.push(date);
    }
  }
  return upcoming;
}

/** Skipped holiday Tuesdays between the first night and `until`, for calendars. */
export function skippedCohortNights(until: string): string[] {
  const skipped: string[] = [];
  for (
    let ms = utcDay(WEEKLY_COHORT_NIGHT.firstNight);
    isoDay(ms) <= until;
    ms += WEEK_MS
  ) {
    if (isHolidayWeek(isoDay(ms))) {
      skipped.push(isoDay(ms));
    }
  }
  return skipped;
}

/** Today's date in Buffalo, so the next night rolls over at local midnight. */
export function buffaloToday(now = new Date()): string {
  return todayIso(now);
}

export function isCohortNightDate(date: string): boolean {
  return upcomingCohortNights(date, 1)[0] === date;
}
