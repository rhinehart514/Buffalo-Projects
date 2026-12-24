import type { SavedNow, SavedOpportunity } from "@/next-steps/contracts";
import { formatBuffaloDate } from "@/time/buffaloDate";
import { DAY_MS } from "@/time/duration";

/** One saved thing as Saved lists it. */
export interface SavedLine {
  readonly id: string;
  readonly title: string;
  /** What it is, whose, and what it pays or offers. */
  readonly facts: string;
  /** Its page; null once there is none to open. */
  readonly path: string | null;
  readonly date: string | null;
  /** "Tue, Jan 5" for a day to be somewhere, "Closes Jan 15" for a deadline. */
  readonly day: string;
  /** What differs from when it was saved. */
  readonly news: string | null;
  readonly state: "open" | "past" | "gone";
}

type Told = Pick<SavedNow, "id" | "title" | "organization"> & {
  readonly date?: string | null | undefined;
  readonly detail?: string | null | undefined;
};

const WORD = [
  ["event:", "Event"],
  ["tuesdays", "Event"],
  ["job:", "Job"],
  ["funding:", "Funding"],
] as const;

const wordOf = (id: string) =>
  WORD.find(([prefix]) => id.startsWith(prefix))?.[1] ?? null;

function dayOf(id: string, date: string, today: string): string {
  const year = date.slice(0, 4) === today.slice(0, 4) ? undefined : "numeric";
  // A deadline a few weeks off needs no year, even past New Year's.
  const far = Math.abs(Date.parse(date) - Date.parse(today)) > 180 * DAY_MS;
  const shown = formatBuffaloDate(date, {
    month: "short",
    year: far ? year : undefined,
    weekday: wordOf(id) === "Event" ? "short" : undefined,
  });
  return wordOf(id) === "Event"
    ? shown
    : `${date < today ? "Closed" : "Closes"} ${shown}`;
}

function line(
  told: Told,
  now: SavedNow | null,
  changed: readonly string[],
  today: string,
): SavedLine {
  const { id, title, organization } = told;
  const date = told.date ?? null;
  const state = now ? "open" : date && date < today ? "past" : "gone";
  const news =
    state === "gone"
      ? wordOf(id) === "Event" && !date
        ? "Over, or no longer listed"
        : "No longer listed"
      : changed.length
        ? changed.join(", ")
        : null;
  return {
    id,
    title: title || "A saved item",
    facts: [wordOf(id), organization, told.detail].filter(Boolean).join(" · "),
    path: now?.path ?? null,
    date,
    day: date ? dayOf(id, date, today) : "",
    news: news && news.charAt(0).toUpperCase() + news.slice(1),
    state,
  };
}

/** A save in the account: what its source says now, else what the save kept. */
export const accountLine = (item: SavedOpportunity, today: string) =>
  line(item.now ?? item, item.now ?? null, item.changed ?? [], today);

/** A save on this device: its name is all it kept once its source is gone. */
export const deviceLine = (
  id: string,
  name: string,
  now: SavedNow | null,
  today: string,
) => line(now ?? { id, title: name, organization: "" }, now, [], today);

/** What changed first; then the rest, soonest day first, undated, then past. */
export function sortLines(lines: readonly SavedLine[]): {
  changed: SavedLine[];
  kept: SavedLine[];
} {
  const rank = (each: SavedLine) =>
    each.state === "past" ? 2 : each.date ? 0 : 1;
  return {
    changed: lines.filter((each) => each.news),
    kept: lines
      .filter((each) => !each.news)
      .sort(
        (a, b) =>
          rank(a) - rank(b) ||
          (a.date ?? "").localeCompare(b.date ?? "") ||
          a.title.localeCompare(b.title),
      ),
  };
}
