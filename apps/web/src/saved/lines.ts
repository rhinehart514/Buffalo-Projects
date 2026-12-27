import { LISTING_KINDS, listingSavedAs } from "@/listings/kinds";
import { type MissingListing, missingWords } from "@/listings/missing";
import { staysOut } from "@/listings/optOut";
import type { SavedNow, SavedOpportunity } from "@/next-steps/contracts";
import { openingSavedAs } from "@/next-steps/openingSaves";
import { OPENING_KIND_LABELS } from "@/openings/contracts";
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
  /** "Tue, Jan 5" to be somewhere, "Closes Jan 15", or "Opens Jan 11". */
  readonly day: string;
  /** What differs from when it was saved, or that we can't tell now. */
  readonly news: string | null;
  /** `unchecked`: not on the site now, and no source showed it closed. */
  readonly state: "open" | "past" | "gone" | "unchecked";
}

type Told = Pick<SavedNow, "id" | "title" | "organization"> & {
  readonly date?: string | null | undefined;
  readonly detail?: string | null | undefined;
  readonly opensAt?: string | null | undefined;
};

const wordOf = (id: string) => {
  const kind = openingSavedAs(id);
  if (kind) {
    return OPENING_KIND_LABELS[kind];
  }
  const listing = listingSavedAs(id);
  return listing && LISTING_KINDS[listing.kind].word;
};

function dayOf(
  id: string,
  date: string,
  today: string,
  opens: boolean,
): string {
  const year = date.slice(0, 4) === today.slice(0, 4) ? undefined : "numeric";
  // A deadline a few weeks off needs no year, even past New Year's.
  const far = Math.abs(Date.parse(date) - Date.parse(today)) > 180 * DAY_MS;
  const shown = formatBuffaloDate(date, {
    month: "short",
    year: far ? year : undefined,
    weekday: wordOf(id) === "Event" ? "short" : undefined,
  });
  if (opens) {
    return `Opens ${shown}`;
  }
  return wordOf(id) === "Event"
    ? shown
    : `${date < today ? "Closed" : "Closes"} ${shown}`;
}

function line(
  told: Told,
  now: SavedNow | null,
  missing: MissingListing,
  changed: readonly string[],
  today: string,
): SavedLine {
  const { id, title, organization } = told;
  const closes = told.date ?? null;
  const opens = told.opensAt ?? null;
  const date = opens ?? closes;
  // A passed day doesn't show an opening closed when we couldn't check it.
  const unsure = openingSavedAs(id) !== null && missing.state === "unchecked";
  const state = now
    ? "open"
    : closes && closes < today && !unsure
      ? "past"
      : missing.state === "closed"
        ? "gone"
        : "unchecked";
  // An opening that left its list says what we can tell of why.
  const why =
    state === "gone" && openingSavedAs(id) !== null && changed.length > 0;
  const news =
    (state === "gone" && !why) || state === "unchecked"
      ? wordOf(id) === "Event" && !date && state === "unchecked"
        ? "Over, or we can’t check it right now"
        : missingWords(missing)
      : changed.length
        ? changed.join(", ")
        : null;
  return {
    id,
    title: title || "A saved item",
    facts: [
      wordOf(id),
      // A place is its own organization: say its name once.
      organization === title ? "" : organization,
      told.detail,
    ]
      .filter(Boolean)
      .join(" · "),
    path: now?.path ?? null,
    date,
    day: date ? dayOf(id, date, today, opens !== null) : "",
    news: news && news.charAt(0).toUpperCase() + news.slice(1),
    state,
  };
}

const UNKNOWN: MissingListing = { state: "unchecked", seenAt: null };

/** A save in the account: what its source says now, else what the save kept. */
export const accountLine = (item: SavedOpportunity, today: string) =>
  line(
    item.now ?? item,
    item.now ?? null,
    item.missing ?? UNKNOWN,
    item.changed ?? [],
    today,
  );

/**
 * A save on this device: its name is all it kept, so one that isn't listed
 * says only that. Null when that name asked to be left out.
 */
export function deviceLine(
  id: string,
  name: string,
  now: SavedNow | null,
  today: string,
): SavedLine | null {
  const told = now ?? { id, title: name, organization: "" };
  return staysOut(told) ? null : line(told, now, UNKNOWN, [], today);
}

/** What changed first; then the rest, soonest day first, undated, then past. */
export function sortLines(lines: readonly SavedLine[]): {
  changed: SavedLine[];
  kept: SavedLine[];
} {
  const rank = (each: SavedLine) =>
    each.state === "past" ? 2 : each.date ? 0 : 1;
  // Not being able to tell is no change.
  const isChanged = (each: SavedLine) =>
    each.news !== null && each.state !== "unchecked";
  return {
    changed: lines.filter(isChanged),
    kept: lines
      .filter((each) => !isChanged(each))
      .sort(
        (a, b) =>
          rank(a) - rank(b) ||
          (a.date ?? "").localeCompare(b.date ?? "") ||
          a.title.localeCompare(b.title),
      ),
  };
}
