import {
  WEEKLY_COHORT_NIGHT,
  buffaloToday,
  upcomingCohortNights,
} from "@/incubator/weeklyNight";

/** Formats a YYYY-MM-DD date without shifting it across time zones. */
export function formatDate(date: string, options: Intl.DateTimeFormatOptions) {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", {
    ...options,
    timeZone: "UTC",
  });
}

export const monthDay = (date: string) =>
  formatDate(date, { month: "short", day: "numeric" });

export const longDate = (date: string) =>
  formatDate(date, { weekday: "long", month: "long", day: "numeric" });

/** The night's start as a `<time>` value. */
export const nightTime = (date: string) =>
  `${date}T${WEEKLY_COHORT_NIGHT.startTime}`;

/** "13 OCT" — the two-digit day and month the schedule tiles show. */
export const flapDate = (date: string) =>
  `${formatDate(date, { day: "2-digit" })} ${formatDate(date, {
    month: "short",
  })}`.toUpperCase();

/** "TUE 13 OCT" — the board's big row. */
export const boardDate = (date: string) =>
  `${formatDate(date, { weekday: "short" })} ${formatDate(date, {
    day: "numeric",
  })} ${formatDate(date, { month: "short" })}`.toUpperCase();

/** Epoch ms for a wall-clock time on `date` in Buffalo, DST included. */
export function buffaloEpoch(date: string, time: string) {
  const asUtc = Date.parse(`${date}T${time}:00Z`);
  const zone = new Intl.DateTimeFormat("en-US", {
    timeZone: WEEKLY_COHORT_NIGHT.timeZone,
    timeZoneName: "shortOffset",
  })
    .formatToParts(asUtc)
    .find(({ type }) => type === "timeZoneName")?.value;
  const [, offsetHours = "0", offsetMinutes = "0"] =
    /GMT([+-]\d+)(?::(\d+))?/.exec(zone ?? "") ?? [];
  const offset =
    Number(offsetHours) * 60 +
    Math.sign(Number(offsetHours)) * Number(offsetMinutes);
  return asUtc - offset * 60_000;
}

/** Where the next night stands: days away, later today, or doors open now. */
export type NightPhase = "ahead" | "today" | "open";

export interface NextNight {
  readonly date: string;
  readonly phase: NightPhase;
}

/** The night to show at `now`; it rolls to the next Tuesday once doors close. */
export function nextNight(now = Date.now()): NextNight {
  const today = buffaloToday(new Date(now));
  const [first = today, second = first] = upcomingCohortNights(today, 2);
  if (first !== today) {
    return { date: first, phase: "ahead" };
  }
  if (now >= buffaloEpoch(first, WEEKLY_COHORT_NIGHT.endTime)) {
    return { date: second, phase: "ahead" };
  }
  const open = now >= buffaloEpoch(first, WEEKLY_COHORT_NIGHT.startTime);
  return { date: first, phase: open ? "open" : "today" };
}

/** "TUE 06 OCT" — fixed-width tiles for the nav, so the chip never changes width. */
export const ticketDate = (date: string) =>
  `${formatDate(date, { weekday: "short" })} ${flapDate(date)}`.toUpperCase();

/** "6 pm" — when doors open. */
export const doorsTime = new Date(
  `1970-01-01T${WEEKLY_COHORT_NIGHT.startTime}:00Z`,
)
  .toLocaleTimeString("en-US", { hour: "numeric", timeZone: "UTC" })
  .toLowerCase();

/** Walking, transit, or driving directions to the door. */
export const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
  WEEKLY_COHORT_NIGHT.address,
)}`;
