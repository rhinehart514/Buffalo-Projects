import type {
  TeamColumn,
  TeamGrouping,
  TeamKey,
  TeamValue,
  TeamWriter,
} from "@buffalo/schema";

import {
  evaluateFormula,
  isNumber,
  isYesNo,
  parseFormula,
  type Formula,
  type FormulaRow,
  type FormulaValue,
} from "./formula";

import {
  MEASURE_DAYS,
  projectsReallyWorkedOn,
  projectsReallyWorkedOnByWeek,
} from "@/projectRecord/measures";
import type { ProjectReadings } from "@/projectRecord/readings";

// A team's table (docs/product.md, 12/14): each of its Projects with its
// readings, the columns the team defined, and readings of the team as a whole.
// Pure, so tests hold it. Every number here is about Projects; nothing
// counts, ranks or compares the people on the team.

const sum = (values: readonly number[]) => values.reduce((a, b) => a + b, 0);

/** The measures a formula reads, from one Project's readings. */
export function formulaRow(readings: ProjectReadings): FormulaRow {
  const { measures } = readings;
  const thisWeek = measures.happened.at(-1);
  return {
    daysWorked: measures.daysWorked,
    daysThisWeek: measures.weekDays.at(-1) ?? 0,
    pace: measures.pace.at(-1) ?? null,
    longestQuiet: measures.longestQuiet,
    sinceEvidence: readings.sinceEvidence,
    quiet: readings.quiet,
    wentLive: measures.wentLive,
    liveThisWeek: thisWeek?.live ?? 0,
    soldThisWeek: thisWeek?.sold ?? 0,
    sessionsThisWeek: measures.sessions.at(-1) ?? 0,
    sessionMinutes: measures.sessionMinutes.at(-1) ?? null,
    lateShare: measures.lateShare,
    eventsThisWeek: readings.weekEvents.at(-1) ?? 0,
    eventsTotal: sum(readings.weekEvents),
    sources: readings.connected.length,
  };
}

/** A value column's cell: what was written, and whose it is. */
export interface WrittenCell {
  readonly kind: "value";
  readonly value: string | number | boolean;
  readonly by: TeamWriter & { readonly name: string };
  readonly at: string;
}
/** A formula column's cell, computed from the row's measures. */
export interface ComputedCell {
  readonly kind: "formula";
  readonly value: FormulaValue;
}
export type TeamCell = WrittenCell | ComputedCell | null;

export interface TeamRowInput {
  readonly project: {
    readonly id: string;
    readonly name: string;
    readonly line: string;
    readonly status: string;
  };
  readonly readings: ProjectReadings;
}

export interface TeamRow extends TeamRowInput {
  readonly measures: FormulaRow;
  /** One cell per column id; null where nothing was written. */
  readonly cells: Readonly<Record<string, TeamCell>>;
}

/** Formula columns parsed once; a stored one that no longer parses reads as null. */
function parsedColumns(columns: readonly TeamColumn[]) {
  return new Map(
    columns.flatMap((column): [string, Formula | null][] => {
      if (column.kind !== "formula") {
        return [];
      }
      try {
        return [[column.id, parseFormula(column.formula)]];
      } catch {
        return [[column.id, null]];
      }
    }),
  );
}

export function teamRows(
  inputs: readonly TeamRowInput[],
  columns: readonly TeamColumn[],
  values: readonly TeamValue[],
  names: Readonly<Record<string, string>>,
): TeamRow[] {
  const formulas = parsedColumns(columns);
  const written = new Map(
    values.map((value) => [`${value.columnId}\n${value.projectId}`, value]),
  );
  return inputs.map((input) => {
    const measures = formulaRow(input.readings);
    const cells: Record<string, TeamCell> = {};
    for (const column of columns) {
      if (column.kind === "formula") {
        const formula = formulas.get(column.id);
        cells[column.id] = {
          kind: "formula",
          value: formula ? evaluateFormula(formula, measures) : null,
        };
        continue;
      }
      const value = written.get(`${column.id}\n${input.project.id}`);
      cells[column.id] = value
        ? {
            kind: "value",
            value: value.value,
            by: { ...value.by, name: names[value.by.uid] ?? "Someone" },
            at: value.at,
          }
        : null;
    }
    return { ...input, measures, cells };
  });
}

export interface TeamReadings {
  /** How many Projects the team is really working on, from days with progress in the last 28 (1 ÷ Σ share²). */
  readonly reallyWorkedOn: number | null;
  /** The same, week by week over twelve weeks, oldest first. */
  readonly reallyWorkedOnByWeek: readonly (number | null)[];
  /** The same from raw activity (every piece of evidence in twelve weeks), not days. */
  readonly reallyWorkedOnByActivity: number | null;
  readonly reallyWorkedOnByActivityByWeek: readonly (number | null)[];
  /** Where the days went: each Project's share of the team's days with progress in twelve weeks. */
  readonly daysWent: readonly {
    readonly projectId: string;
    readonly days: number;
    readonly share: number | null;
  }[];
  /** Days with progress on any Project, per week. */
  readonly teamWeekDays: readonly number[];
}

export function teamReadings(rows: readonly TeamRowInput[]): TeamReadings {
  const measures = rows.map((row) => row.readings.measures);
  const days = rows.map((row) => sum(row.readings.measures.weekDays));
  const total = sum(days);
  const weeks = MEASURE_DAYS / 7;
  return {
    reallyWorkedOn: projectsReallyWorkedOn(measures.map((m) => m.daysWorked)),
    reallyWorkedOnByWeek: projectsReallyWorkedOnByWeek(measures),
    reallyWorkedOnByActivity: projectsReallyWorkedOn(
      rows.map((row) => sum(row.readings.weekEvents)),
    ),
    reallyWorkedOnByActivityByWeek: Array.from({ length: weeks }, (_, w) =>
      projectsReallyWorkedOn(
        rows.map((row) => row.readings.weekEvents[w] ?? 0),
      ),
    ),
    daysWent: rows
      .map((row, i) => ({
        projectId: row.project.id,
        days: days[i]!,
        share: total ? days[i]! / total : null,
      }))
      .sort((a, b) => b.days - a.days),
    teamWeekDays: Array.from({ length: weeks }, (_, w) => {
      // A day counts once however many Projects moved on it.
      let active = 0;
      for (let d = w * 7; d < w * 7 + 7; d += 1) {
        if (measures.some((m) => m.days[d] === 1)) {
          active += 1;
        }
      }
      return active;
    }),
  };
}

/* Saved groupings */

type Sortable = string | number | boolean | null;

function keyValue(row: TeamRow, key: TeamKey): Sortable {
  if (key === "name") {
    return row.project.name;
  }
  if (key.startsWith("column:")) {
    const cell = row.cells[key.slice("column:".length)];
    return cell ? cell.value : null;
  }
  const field = key as keyof FormulaRow;
  return Object.hasOwn(row.measures, field) ? row.measures[field] : null;
}

/** Nulls last either way; then numbers, yes before no, text by its letters. */
function compare(a: Sortable, b: Sortable): number {
  if (isNumber(a) && isNumber(b)) {
    return a - b;
  }
  if (isYesNo(a) && isYesNo(b)) {
    return Number(a) - Number(b);
  }
  return String(a).localeCompare(String(b));
}

export interface GroupedRows {
  /** The group's value as text; null for one group of every row. */
  readonly group: string | null;
  readonly rows: readonly TeamRow[];
}

/**
 * The rows a grouping shows: those its filter comes out true for, in its
 * order, in its groups. A filter that no longer parses shows nothing, so a
 * broken view never pretends to be the whole team.
 */
export function applyGrouping(
  rows: readonly TeamRow[],
  grouping: TeamGrouping,
): GroupedRows[] {
  let filter: Formula | null = null;
  let broken = false;
  if (grouping.filter) {
    try {
      filter = parseFormula(grouping.filter);
    } catch {
      broken = true;
    }
  }
  const shown = broken
    ? []
    : rows.filter((row) =>
        filter ? evaluateFormula(filter, row.measures) === true : true,
      );
  const sorted = [...shown].sort((a, b) => {
    for (const { key, direction } of grouping.sort) {
      const left = keyValue(a, key);
      const right = keyValue(b, key);
      if (left === null || right === null) {
        if (left !== right) {
          return left === null ? 1 : -1;
        }
        continue;
      }
      const order = compare(left, right);
      if (order !== 0) {
        return direction === "asc" ? order : -order;
      }
    }
    return 0;
  });
  const groupBy = grouping.groupBy;
  if (!groupBy) {
    return [{ group: null, rows: sorted }];
  }
  const groups = new Map<string, TeamRow[]>();
  for (const row of sorted) {
    const value = keyValue(row, groupBy);
    const label =
      value === null
        ? "None"
        : isYesNo(value)
          ? value
            ? "Yes"
            : "No"
          : String(value);
    groups.set(label, [...(groups.get(label) ?? []), row]);
  }
  return [...groups].map(([group, grouped]) => ({ group, rows: grouped }));
}
