import type { MeasureKey } from "./words";

import { QUIET_DAYS } from "@/projectRecord/measures";
import type { ProjectReadings } from "@/projectRecord/readings";

// How the Projects rows are arranged (12/14): what arrived since the last
// look rises to the top, projects quiet fourteen days or more fold into one
// row, and the command field's view narrows them. Pure, so tests hold it.

/** The parts of a project's readings the row rules read. */
export type RowReading = Pick<
  ProjectReadings,
  "sinceEvidence" | "arrived" | "reports"
> & {
  readonly measures: Pick<ProjectReadings["measures"], "weekDays">;
};

/** What the command field asked to see. */
export type RowView =
  | { readonly kind: "all" }
  | { readonly kind: "filter"; readonly text: string }
  | { readonly kind: "quiet"; readonly days: number }
  | { readonly kind: "moving" };

export interface Arranged<T> {
  /** Rows shown, arrived first (newest first), then in the order given. */
  readonly shown: readonly T[];
  /** Quiet rows folded into one row; empty when none fold. */
  readonly folded: readonly T[];
}

interface Rowish {
  readonly id: string;
  readonly name: string;
}

/** A project whose sources report progress and have read none in 14+ days. */
export function foldsAway(r: RowReading | undefined): boolean {
  return Boolean(
    r &&
    r.reports.progress &&
    !r.arrived &&
    r.sinceEvidence !== null &&
    r.sinceEvidence >= QUIET_DAYS,
  );
}

export function arrangeRows<T extends Rowish>(
  rows: readonly T[],
  read: Readonly<Record<string, RowReading>>,
  view: RowView,
): Arranged<T> {
  const named = (row: T) =>
    view.kind !== "filter" ||
    row.name.toLowerCase().includes(view.text.trim().toLowerCase());
  const inView = rows.filter((row) => {
    const r = read[row.id];
    if (view.kind === "quiet") {
      return Boolean(
        r && r.reports.progress && (r.sinceEvidence ?? Infinity) >= view.days,
      );
    }
    if (view.kind === "moving") {
      return Boolean(r && (r.measures.weekDays.at(-1) ?? 0) > 0);
    }
    return named(row);
  });
  const arrived = inView
    .filter((row) => read[row.id]?.arrived)
    .sort((a, b) =>
      (read[b.id]?.arrived?.latest ?? "").localeCompare(
        read[a.id]?.arrived?.latest ?? "",
      ),
    );
  const rest = inView.filter((row) => !read[row.id]?.arrived);
  // Asked for by name or for quiet ones: nothing folds.
  if (view.kind !== "all") {
    return { shown: [...arrived, ...rest], folded: [] };
  }
  const folded = rest
    .filter((row) => foldsAway(read[row.id]))
    .sort(
      (a, b) =>
        (read[a.id]?.sinceEvidence ?? 0) - (read[b.id]?.sinceEvidence ?? 0),
    );
  // One quiet project stays a row: a fold of one saves nothing.
  if (folded.length < 2) {
    return { shown: [...arrived, ...rest], folded: [] };
  }
  return {
    shown: [...arrived, ...rest.filter((row) => !folded.includes(row))],
    folded,
  };
}

/** "3 quiet · 68 to 80 days". */
export function foldLabel(
  folded: readonly Rowish[],
  read: Readonly<Record<string, RowReading>>,
): string {
  const days = folded
    .map((row) => read[row.id]?.sinceEvidence ?? 0)
    .sort((a, b) => a - b);
  const low = days[0] ?? 0;
  const high = days.at(-1) ?? 0;
  return `${folded.length} quiet · ${low === high ? `${low} days` : `${low} to ${high} days`}`;
}

/** The cells something arrived in since the last look. */
export function changedKeys(r: RowReading | undefined): Set<MeasureKey> {
  const keys = new Set<MeasureKey>();
  const arrived = r?.arrived;
  if (!arrived) {
    return keys;
  }
  if (arrived.progress) {
    for (const key of [
      "health",
      "days",
      "pace",
      "sessions",
      "when",
      "quiet",
    ] as const) {
      keys.add(key);
    }
  }
  if (arrived.live) {
    keys.add("happened");
  }
  if (arrived.saved && r.reports.saved) {
    keys.add("agents");
  }
  return keys;
}

const WEEKDAY = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  weekday: "short",
});
const DATE = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  month: "short",
  day: "numeric",
});
const TIME = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  hour: "numeric",
  minute: "2-digit",
});
const DAY = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/New_York",
});

/** "since 9:40 AM" today, "since Tue" this week, "since Dec 3" before. */
export function sinceWord(since: string, now: Date): string {
  const at = Date.parse(since);
  if (DAY.format(at) === DAY.format(now)) {
    return `since ${TIME.format(at)}`;
  }
  if (now.getTime() - at < 6 * 86_400_000) {
    return `since ${WEEKDAY.format(at)}`;
  }
  return `since ${DATE.format(at)}`;
}
