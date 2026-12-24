import { TITLE_LIMIT } from "@/lib/searchSnippet";
import { formatBuffaloDate } from "@/time/buffaloDate";

/** Words the event pages share: dates, titles and answered questions. */

/** A question a searcher asks, answered from the listings on the page. */
export interface EventAnswer {
  readonly question: string;
  readonly answer: string;
}

/** "Nov 12" */
export function shortDate(date: string): string {
  return formatBuffaloDate(date, { month: "short", year: undefined });
}

/** "Thu, Nov 12" */
export function shortDay(date: string): string {
  return formatBuffaloDate(date, {
    weekday: "short",
    month: "short",
    year: undefined,
  });
}

/** "Thursday, November 12" */
export function longDay(date: string): string {
  return formatBuffaloDate(date, { weekday: "long", year: undefined });
}

/** "Thursday, November 12, 2026" */
export function longDate(date: string): string {
  return formatBuffaloDate(date, { weekday: "long" });
}

/** "Oct 31–Nov 2", or "Nov 7–9" within one month. */
export function dateRangeLabel(start: string, end: string): string {
  if (start === end) {
    return shortDate(start);
  }
  const sameMonth = start.slice(0, 7) === end.slice(0, 7);
  return `${shortDate(start)}–${
    sameMonth
      ? formatBuffaloDate(end, { month: undefined, year: undefined })
      : shortDate(end)
  }`;
}

/** The first title a search result shows whole, else the shortest. */
export function firstFitting(candidates: readonly string[]): string {
  return (
    candidates.find((candidate) => candidate.length <= TITLE_LIMIT) ??
    candidates.at(-1)!
  );
}

/** The wording most of a page's listings use; ties go alphabetically. */
export function mostCommon(values: readonly string[]): string | null {
  const counts = new Map<string, number>();
  for (const value of values) {
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return (
    [...counts.entries()].sort(
      (a, b) => b[1] - a[1] || a[0].localeCompare(b[0]),
    )[0]?.[0] ?? null
  );
}
