import {
  connectorForKind,
  SOURCE_CONNECTORS,
  sourceKindsWhere,
  type KeyConnector,
  type SourceConnector,
  type SourceKind,
} from "@buffalo/schema";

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
  /** Kinds whose evidence feeds it. */
  readonly fedBy: readonly SourceKind[];
  /** What its empty slot asks for, the first one named. */
  readonly asksFor: readonly SourceKind[];
}

/*
 * The charts read progress and what went live from the same facts
 * (`measureReports`). A site's check says when we looked, not when anyone
 * worked, so a site fills none of these.
 */
const PROGRESS = {
  fedBy: sourceKindsWhere(({ work }) => work !== null),
  asksFor: ["repo", "payments"],
} as const;
const WENT_LIVE = {
  fedBy: sourceKindsWhere(({ wentLive }) => wentLive !== null),
  asksFor: ["repo"],
} as const;
const only = (kind: SourceKind) => ({ fedBy: [kind], asksFor: [kind] });

/** The Projects table's columns, in its order, then Sold and People reached. */
export const COVERAGE: readonly CoverageColumn[] = [
  { key: "days", label: FORMULAS.days.name, ...PROGRESS },
  { key: "pace", label: FORMULAS.pace.name, ...PROGRESS },
  { key: "happened", label: FORMULAS.happened.name, ...WENT_LIVE },
  { key: "agents", label: FORMULAS.agents.name, ...only("repo") },
  { key: "sessions", label: FORMULAS.sessions.name, ...PROGRESS },
  { key: "when", label: FORMULAS.when.name, ...PROGRESS },
  { key: "quiet", label: FORMULAS.quiet.name, ...PROGRESS },
  { key: "sold", label: "Sold", ...only("payments") },
  { key: "reached", label: "Reached", ...only("analytics") },
];

export function isFilled(
  column: CoverageColumn,
  connected: readonly SourceKind[],
): boolean {
  return column.fedBy.some((kind) => connected.includes(kind));
}

/** The connector a person would paste a key for to fill this column, if any. */
export function keyFor(column: CoverageColumn): KeyConnector | null {
  const [kind] = column.asksFor;
  return kind ? connectorForKind(kind) : null;
}

/** The marks an empty column names: GitHub, Stripe or Plausible. */
export function marksOf(column: CoverageColumn): readonly Marked[] {
  const seen = new Set<string>();
  return column.asksFor.flatMap((kind) => {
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
  connector: SourceConnector,
  connected: readonly SourceKind[],
): readonly ColumnKey[] {
  const after = [...connected, SOURCE_CONNECTORS[connector].kind];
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
