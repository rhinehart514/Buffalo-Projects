import { WEEKLY_COHORT_NIGHT } from "@/incubator/weeklyNight";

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
