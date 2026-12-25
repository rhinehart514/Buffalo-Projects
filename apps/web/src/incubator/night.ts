import {
  WEEKLY_COHORT_NIGHT,
  upcomingCohortNights,
} from "@/incubator/weeklyNight";
import { buffaloEpoch, formatBuffaloDate, todayIso } from "@/time/buffaloDate";

export const longDate = (date: string) =>
  formatBuffaloDate(date, { weekday: "long", year: undefined });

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
