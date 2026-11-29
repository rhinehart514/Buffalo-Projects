// The one live line beside the dock: what just happened, or what's next.
// Pure: it reads the table model and says one thing, or nothing.

import { buffaloDay } from "../listsModel";
import { eventHref, projectPath } from "../paths";
import type { CallRow, PersonRef, ProjectRow, TableModel } from "../tableModel";

export interface NowLine {
  /** Who or when, said first: "Tasha Okafor", "Tomorrow". */
  readonly lead: string;
  /** What: "opened Buffalo Projects", "Buffalo Open Coffee Club". */
  readonly what: string;
  /** How long ago, when it is something that happened. */
  readonly ago?: string | undefined;
  readonly href: string;
  /** What the line wears folded: the person's face, or the day's date. */
  readonly face?: PersonRef | undefined;
  readonly date?:
    | { readonly day: string; readonly weekday: string }
    | undefined;
}

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const WEEKDAY = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  timeZone: "UTC",
});

const SHORT = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  timeZone: "UTC",
});

function agoWords(ms: number): string {
  if (ms < HOUR) {
    return `${Math.max(1, Math.round(ms / 60_000))} min ago`;
  }
  if (ms < DAY) {
    return `${Math.round(ms / HOUR)} h ago`;
  }
  return `${Math.round(ms / DAY)} d ago`;
}

/**
 * A fresh open (within a day) comes first: someone just looked at your work.
 * Else the next event you're going to in the coming week. Else the latest
 * open in the past week. Else nothing: the dock stays quiet.
 */
/** What the line reads: the clock, each project's openers, and the events. */
export interface NowInput {
  readonly nowMs: TableModel["nowMs"];
  readonly rows: readonly Pick<ProjectRow, "id" | "name" | "openers">[];
  readonly calls: readonly Pick<
    CallRow,
    "id" | "kind" | "name" | "going" | "closes"
  >[];
}

export function nowLine(model: NowInput): NowLine | null {
  const opens = model.rows
    .flatMap((row) =>
      row.openers.map((opener) => ({ row, opener, ms: Date.parse(opener.at) })),
    )
    .filter(({ ms }) => Number.isFinite(ms) && ms <= model.nowMs)
    .sort((a, b) => b.ms - a.ms);
  const latest = opens[0];
  const open = (): NowLine | null =>
    latest
      ? {
          lead: latest.opener.person.anyone
            ? "Someone with the link"
            : latest.opener.person.name,
          what: `opened ${latest.row.name}`,
          ago: agoWords(model.nowMs - latest.ms),
          href: projectPath(latest.row),
          face: latest.opener.person,
        }
      : null;
  if (latest && model.nowMs - latest.ms < DAY) {
    return open();
  }
  const today = buffaloDay(model.nowMs);
  const weekOut = buffaloDay(model.nowMs + 7 * DAY);
  const tomorrow = buffaloDay(model.nowMs + DAY);
  // The soonest event they're going to this week, the first of any tied.
  let next: (typeof model.calls)[number] | undefined;
  for (const call of model.calls) {
    if (
      call.kind === "event" &&
      call.going &&
      call.closes !== undefined &&
      call.closes >= today &&
      call.closes <= weekOut &&
      (!next?.closes || call.closes.localeCompare(next.closes) < 0)
    ) {
      next = call;
    }
  }
  if (next?.closes) {
    return {
      lead:
        next.closes === today
          ? "Today"
          : next.closes === tomorrow
            ? "Tomorrow"
            : WEEKDAY.format(new Date(`${next.closes}T12:00:00Z`)),
      what: next.name,
      href: eventHref(next.id),
      date: {
        day: String(Number(next.closes.slice(8))),
        weekday: SHORT.format(new Date(`${next.closes}T12:00:00Z`)),
      },
    };
  }
  if (latest && model.nowMs - latest.ms < 7 * DAY) {
    return open();
  }
  return null;
}
