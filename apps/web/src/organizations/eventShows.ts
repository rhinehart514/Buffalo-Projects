import { formatBuffaloDate } from "@/time/buffaloDate";

/** An event on its next date, with the later dates of the same show. */
export interface EventShow<Event> {
  readonly event: Event;
  readonly date: string | undefined;
  /** The same show's later dates, YYYY-MM-DD, soonest first. */
  readonly later: readonly string[];
}

/**
 * One line per show, not per night: two nights of one concert, or a class
 * every Tuesday, is one thing with several dates. Keeps the order it is given,
 * which is soonest first.
 */
export function eventShows<Event extends { readonly name: string }>(
  dated: readonly {
    readonly event: Event;
    readonly date?: string | undefined;
  }[],
): readonly EventShow<Event>[] {
  const shows = new Map<
    string,
    { event: Event; date: string | undefined; later: string[] }
  >();
  for (const { event, date } of dated) {
    const key = event.name.trim().toLowerCase();
    const show = shows.get(key);
    if (!show) {
      shows.set(key, { event, date, later: [] });
    } else if (date && date !== show.date && !show.later.includes(date)) {
      show.later.push(date);
    }
  }
  return [...shows.values()];
}

const DATES_NAMED = 3;

/** "Jan 16", "Jan 16 and Jan 17", "Jan 16, Jan 17, Jan 18 and 9 more dates". */
export function laterDates(dates: readonly string[]): string {
  const named = dates.slice(0, DATES_NAMED).map((date) =>
    formatBuffaloDate(`${date}T12:00:00Z`, {
      month: "short",
      year: undefined,
    }),
  );
  const more = dates.length - named.length;
  if (more > 0) {
    return `${named.join(", ")} and ${more} more ${more === 1 ? "date" : "dates"}`;
  }
  return named.length > 1
    ? `${named.slice(0, -1).join(", ")} and ${named.at(-1)}`
    : (named[0] ?? "");
}
