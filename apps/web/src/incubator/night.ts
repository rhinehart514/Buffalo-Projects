import {
  WEEKLY_COHORT_NIGHT,
  upcomingCohortNights,
} from "@/incubator/weeklyNight";
import { todayIso } from "@/time/buffaloDate";
import { buffaloEpoch } from "@/time/buffaloDate";

/** Formats a YYYY-MM-DD date without shifting it across time zones. */
export function formatDate(date: string, options: Intl.DateTimeFormatOptions) {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", {
    ...options,
    timeZone: "UTC",
  });
}

export const longDate = (date: string) =>
  formatDate(date, { weekday: "long", month: "long", day: "numeric" });

export const nightTime = (date: string) =>
  `${date}T${WEEKLY_COHORT_NIGHT.startTime}`;

/** Where the next night stands: days away, later today, or doors open now. */
export type NightPhase = "ahead" | "today" | "open";

export interface NextNight {
  readonly date: string;
  readonly phase: NightPhase;
}

/** The night to show at `now`; it rolls to the next Tuesday once doors close. */
export function nextNight(now = Date.now()): NextNight {
  const today = todayIso(new Date(now));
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
