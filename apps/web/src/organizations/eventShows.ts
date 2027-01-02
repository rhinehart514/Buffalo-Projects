import { formatBuffaloDate } from "@/time/buffaloDate";

/** An event on its next date, with the later dates of the same show. */
export interface EventShow<Event> {
  readonly event: Event;
  readonly date: string | undefined;
  /** The same show's later dates, YYYY-MM-DD, soonest first. */
  readonly later: readonly string[];
  /** Other listings of the show are folded in, even one on the same day. */
  readonly folded: boolean;
}

/**
 * One line per show, not per night: two nights of one concert, or a class
 * every Tuesday, is one thing with several dates. The same name at another
 * place, like a library's LEGO club at two branches, is its own line. Keeps the order it is given,
 * which is soonest first.
 */
export function eventShows<
  Event extends { readonly name: string; readonly venueLabel?: string | null },
>(
  dated: readonly {
    readonly event: Event;
    readonly date?: string | undefined;
  }[],
): readonly EventShow<Event>[] {
  const shows = new Map<
    string,
    { event: Event; date: string | undefined; later: string[]; folded: boolean }
  >();
  for (const { event, date } of dated) {
    const key = [event.name, event.venueLabel ?? ""]
      .map((words) => words.trim().toLowerCase())
      .join("\n");
    const show = shows.get(key);
    if (!show) {
      shows.set(key, { event, date, later: [], folded: false });
      continue;
    }
    show.folded = true;
    if (date && date !== show.date && !show.later.includes(date)) {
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
