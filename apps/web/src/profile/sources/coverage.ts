import type { KeyConnector, SourceKind } from "@buffalo/schema";

import { kindMark, type Marked } from "@/profile/marks";
import { FORMULAS, type MeasureKey } from "@/profile/projects/measures/words";
import type { ProjectReadings } from "@/projectRecord/readings";

/*
 * The coverage map's arithmetic, pure: which kinds of source fill each
 * column of the Projects table (plus the two Stripe and Plausible fill on
 * their own), which cells of a project are filled now, and which a source
 * would fill. Filled means a connected source feeds it; the chart then
 * says what that source wrote, zeros included.
 */

export type ColumnKey = MeasureKey | "sold" | "reached";

export interface CoverageColumn {
  readonly key: ColumnKey;
  readonly label: string;
  /** Kinds whose evidence feeds it, the first one named on its empty slot. */
  readonly fedBy: readonly SourceKind[];
}

/** Any evidence a reader writes: commits, deploys, checks, payments. */
const ANY: readonly SourceKind[] = ["repo", "site", "payments"];

const FED_BY: Readonly<Record<MeasureKey, readonly SourceKind[]>> = {
  // Health reads every part; it is not a column of its own on the map.
  health: ["repo", "site", "analytics", "payments"],
  days: ANY,
  pace: ANY,
  happened: ["repo", "site"],
  agents: ["repo"],
  sessions: ANY,
  when: ANY,
  quiet: ANY,
};

/** The Projects table's columns, in its order, then Sold and People reached. */
export const COVERAGE: readonly CoverageColumn[] = [
  ...(
    ["days", "pace", "happened", "agents", "sessions", "when", "quiet"] as const
  ).map((key) => ({ key, label: FORMULAS[key].name, fedBy: FED_BY[key] })),
  { key: "sold", label: "Sold", fedBy: ["payments"] },
  { key: "reached", label: "Reached", fedBy: ["analytics"] },
];

/** The two sources Sources connects with a key, and the kind each one is. */
export const KEYED: Readonly<Record<KeyConnector, SourceKind>> = {
  stripe: "payments",
  plausible: "analytics",
};

export function isFilled(
  column: CoverageColumn,
  connected: readonly SourceKind[],
): boolean {
  return column.fedBy.some((kind) => connected.includes(kind));
}

/** The connector a person would paste a key for to fill this column, if any. */
export function keyFor(column: CoverageColumn): KeyConnector | null {
  const kind = column.fedBy[0];
  return kind === "payments"
    ? "stripe"
    : kind === "analytics"
      ? "plausible"
      : null;
}

/** The marks an empty column names: GitHub, a site, Stripe or Plausible. */
export function marksOf(column: CoverageColumn): readonly Marked[] {
  const seen = new Set<string>();
  return column.fedBy.flatMap((kind) => {
    const mark = kindMark(kind);
    if (seen.has(mark.name)) {
      return [];
    }
    seen.add(mark.name);
    return [mark];
  });
}

/** How many of a project's cells read a source now. */
export function filledCount(connected: readonly SourceKind[]): number {
  return COVERAGE.filter((column) => isFilled(column, connected)).length;
}

/**
 * Fold a project's row into one slot when most of its cells are empty, so
 * a project with nothing connected is one line, not nine Connect buttons.
 */
export function folds(connected: readonly SourceKind[]): boolean {
  return filledCount(connected) * 2 < COVERAGE.length;
}

/** The columns a connector would fill for a project that lacks them now. */
export function wouldFill(
  connector: KeyConnector,
  connected: readonly SourceKind[],
): readonly ColumnKey[] {
  const after = [...connected, KEYED[connector]];
  return COVERAGE.filter(
    (column) => !isFilled(column, connected) && isFilled(column, after),
  ).map((column) => column.key);
}

/** Every day's pieces of evidence across the given readings, oldest first. */
export function evidenceByDay(
  readings: readonly ProjectReadings[],
  days: number,
): number[] {
  return Array.from({ length: days }, (_, d) =>
    readings.reduce(
      (sum, r) =>
        sum +
        Object.values(r.sourceDays).reduce((n, row) => n + (row[d] ?? 0), 0),
      0,
    ),
  );
}

/** A daily series summed into twelve weeks. */
export function byWeek(daily: readonly number[], weeks: number): number[] {
  return Array.from({ length: weeks }, (_, w) =>
    daily.slice(w * 7, w * 7 + 7).reduce((a, b) => a + b, 0),
  );
}
