import type { MeasureKey } from "./words";

import { QUIET_DAYS } from "@/projectRecord/measures";
import { needOf } from "@/projectRecord/needs";
import type { ProjectReadings } from "@/projectRecord/readings";
import { BUFFALO_TIME_ZONE } from "@/time/buffaloDate";
import { DAY_MS } from "@/time/duration";

// How the Projects rows are arranged (12/14): what arrived since the last
// look rises to the top, then what needs the person (12/16, needs.ts),
// projects quiet fourteen days or more fold into one row, and the command
// field's view narrows them. Pure, so tests hold it.

/** The parts of a project's readings the row rules read. */
export type RowReading = Pick<
  ProjectReadings,
  "sinceEvidence" | "arrived" | "reports" | "checkedAt" | "quiet"
> & {
  readonly measures: Pick<ProjectReadings["measures"], "weekDays" | "pace">;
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

/**
 * A project whose sources report progress and have read none in 14+ days,
 * or none in the twelve weeks read. One not read yet stays up.
 */
export function foldsAway(r: RowReading | undefined): boolean {
  return Boolean(
    r &&
    r.reports.progress &&
    !r.arrived &&
    (r.sinceEvidence === null
      ? r.checkedAt !== null
      : r.sinceEvidence >= QUIET_DAYS),
  );
}

/** Days since progress for ordering: none in twelve weeks sorts last. */
const quietFor = (r: RowReading | undefined) =>
  r?.sinceEvidence ?? Number.POSITIVE_INFINITY;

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
  // What needs the person comes next, before what is going as usual.
  const needs = (row: T) => needOf(row.id, read[row.id]) !== null;
  const rest = [
    ...inView.filter((row) => !read[row.id]?.arrived && needs(row)),
    ...inView.filter((row) => !read[row.id]?.arrived && !needs(row)),
  ];
  // Asked for by name or for quiet ones: nothing folds.
  if (view.kind !== "all") {
    return { shown: [...arrived, ...rest], folded: [] };
  }
  const folded = rest
    .filter((row) => foldsAway(read[row.id]))
    .sort((a, b) => quietFor(read[a.id]) - quietFor(read[b.id]));
  // One quiet project stays a row: a fold of one saves nothing.
  if (folded.length < 2) {
    return { shown: [...arrived, ...rest], folded: [] };
  }
  return {
    shown: [...arrived, ...rest.filter((row) => !folded.includes(row))],
    folded,
  };
}

/**
 * "3 quiet · 68 to 80 days"; with one read with nothing in twelve weeks,
 * "3 quiet · 68+ days"; all of them, "2 quiet · 12+ weeks".
 */
export function foldLabel(
  folded: readonly Rowish[],
  read: Readonly<Record<string, RowReading>>,
): string {
  const days = folded
    .map((row) => quietFor(read[row.id]))
    .sort((a, b) => a - b);
  const word = (n: number) => (Number.isFinite(n) ? `${n} days` : "12+ weeks");
  const low = days[0] ?? 0;
  const high = days.at(-1) ?? 0;
  const span =
    low === high
      ? word(low)
      : Number.isFinite(high)
        ? `${low} to ${high} days`
        : `${low}+ days`;
  return `${folded.length} quiet · ${span}`;
}

/**
 * Rows whose project has no source at all, once its readings are in. Two or
 * more fold into one row; one stays a row, as a quiet one does.
 */
export function bareRows<T extends Rowish>(
  rows: readonly T[],
  read: Readonly<Record<string, Pick<ProjectReadings, "connected">>>,
): readonly T[] {
  const bare = rows.filter((row) => read[row.id]?.connected.length === 0);
  return bare.length < 2 ? [] : bare;
}

/** One Stage's rows, and the ones folded inside it. */
export interface StageRows<T, S> {
  readonly stage: S;
  readonly shown: readonly T[];
  /** Quiet ones, folded into one row. */
  readonly folded: readonly T[];
  /** Ones with no source, folded into one row. */
  readonly bare: readonly T[];
  /** Every row of the Stage, folded ones included. */
  readonly count: number;
}

/**
 * The rows under their Stage, in the order the Stages are given. A Stage
 * folds its own quiet rows, so its count is every project at that Stage and
 * agrees with the Stage bar above. A Stage with no row is left out.
 */
export function stageRows<
  S extends string,
  T extends Rowish & { readonly stage: S },
>(
  rows: readonly T[],
  read: Readonly<
    Record<string, RowReading & Pick<ProjectReadings, "connected">>
  >,
  view: RowView,
  stages: readonly S[],
): readonly StageRows<T, S>[] {
  return stages.flatMap((stage) => {
    const { shown, folded } = arrangeRows(
      rows.filter((row) => row.stage === stage),
      read,
      view,
    );
    const bare = view.kind === "all" ? bareRows(shown, read) : [];
    const count = shown.length + folded.length;
    return count
      ? [
          {
            stage,
            shown: shown.filter((row) => !bare.includes(row)),
            folded,
            bare,
            count,
          },
        ]
      : [];
  });
}

const REPO_ADDRESS = /^(?:https?:\/\/)?github\.com\/[^/\s]+\/([^/\s]+?)\/?$/iu;

/**
 * A project still named by its repository's address reads as the repository:
 * "github.com/ada/koda" is "koda". Any other name is shown as kept.
 */
export function shownName(name: string): string {
  return REPO_ADDRESS.exec(name.trim())?.[1] ?? name;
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
  timeZone: BUFFALO_TIME_ZONE,
  weekday: "short",
});
const DATE = new Intl.DateTimeFormat("en-US", {
  timeZone: BUFFALO_TIME_ZONE,
  month: "short",
  day: "numeric",
});
const TIME = new Intl.DateTimeFormat("en-US", {
  timeZone: BUFFALO_TIME_ZONE,
  hour: "numeric",
  minute: "2-digit",
});
const DAY = new Intl.DateTimeFormat("en-CA", {
  timeZone: BUFFALO_TIME_ZONE,
});

/** "since 9:40 AM" today, "since Tue" this week, "since Dec 3" before. */
export function sinceWord(since: string, now: Date): string {
  const at = Date.parse(since);
  if (DAY.format(at) === DAY.format(now)) {
    return `since ${TIME.format(at)}`;
  }
  if (now.getTime() - at < 6 * DAY_MS) {
    return `since ${WEEKDAY.format(at)}`;
  }
  return `since ${DATE.format(at)}`;
}
