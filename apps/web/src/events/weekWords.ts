import type { WeekCard, WeekDay } from "./week";

import { formatClock } from "@/time/buffaloDate";

/** How the week says its times and days. */

/** "week of Jan 4" as a label: "Week of Jan 4". */
export function sentence(words: string): string {
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** "6–8 PM", "11 AM–1 PM", or "7 PM" when the host gave no end. */
export function cardTime(card: Pick<WeekCard, "start" | "end">): string {
  if (card.start === null) {
    return "All day";
  }
  const start = formatClock(card.start, "6 PM");
  if (card.end === null) {
    return start;
  }
  const sameHalf = card.start < 720 === card.end < 720;
  return `${sameHalf ? start.replace(/ [AP]M$/u, "") : start}–${formatClock(card.end, "6 PM")}`;
}

/** First start to last start: "10 AM–4 PM", "All day" when none has a time. */
export function stackTime(stack: {
  readonly cards: readonly Pick<WeekCard, "start">[];
}): string {
  const starts = stack.cards.flatMap((card) =>
    card.start === null ? [] : [card.start],
  );
  if (starts.length === 0) {
    return "All day";
  }
  const first = Math.min(...starts);
  const last = Math.max(...starts);
  return first === last
    ? formatClock(first, "6 PM")
    : `${formatClock(first, "6 PM")}–${formatClock(last, "6 PM")}`;
}

/** "Mon–Fri" for days in a row, else "5 days". */
export function runDays(
  dates: readonly string[],
  days: readonly Pick<WeekDay, "date" | "weekday">[],
): string {
  const at = dates.map((date) => days.findIndex((day) => day.date === date));
  const consecutive = at.every(
    (index, position) => position === 0 || index === at[position - 1]! + 1,
  );
  const first = days[at[0]!];
  const last = days[at.at(-1)!];
  return consecutive && first && last
    ? `${first.weekday}–${last.weekday}`
    : `${dates.length} days`;
}

/** "Starts in 18 min", "Starts in 2 hr". */
export function startsIn(minutes: number): string {
  return minutes < 60
    ? `Starts in ${Math.max(1, minutes)} min`
    : `Starts in ${Math.round(minutes / 60)} hr`;
}
