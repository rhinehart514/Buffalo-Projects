import type { TrainingToday } from "./catalog";

import { formatBuffaloDate } from "@/time/buffaloDate";

/** "Sep 29", with its year once that isn't this year. */
function shortDay(day: string, today: string): string {
  return formatBuffaloDate(day, {
    month: "short",
    year: day.slice(0, 4) === today.slice(0, 4) ? undefined : "numeric",
  });
}

/** "Open until Sep 29", "Opens Apr 1", "Closed Oct 23, 2026"; null for a class. */
export function applicationsLine(
  { applications }: Pick<TrainingToday, "applications">,
  today: string,
): string | null {
  if (!applications) {
    return null;
  }
  const { state, window } = applications;
  switch (state) {
    case "open":
      return `Open until ${shortDay(window.closes, today)}`;
    case "later":
      return `Opens ${shortDay(window.opens, today)}`;
    case "closed":
      return `Closed ${shortDay(window.closes, today)}`;
  }
}

/** "Opens again Feb 9." after a window that is about to close. */
export function opensAgainLine(
  { applications }: Pick<TrainingToday, "applications">,
  today: string,
): string | null {
  return applications?.next
    ? `Opens again ${shortDay(applications.next.opens, today)}.`
    : null;
}
