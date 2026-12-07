import {
  checkDataSchema,
  measureCategory,
  measureDataSchema,
  OUTCOME_WINDOW_DAYS,
  POOL_MINIMUM,
  readingDataSchema,
  type PooledOutcome,
  type RecordEvent,
  type RecordLoop,
  type RecordOutcome,
  type RecordProject,
  type RecordStage,
} from "@buffalo/schema";

import type { TrendDay } from "./core";

/**
 * What moved after a ship, read only from what was recorded: each measure's
 * last value in the week before and the week after, checks whose result
 * changed, and serious open work on the day before and a week on. Nothing
 * here says why. Pure: the store brings the events, loops and trend.
 */

const DAY = 86_400_000;

export interface Ship {
  readonly eventId: string;
  readonly kind: "deploy" | "release" | "task";
  readonly title: string;
  readonly at: string;
  readonly by: string | null;
}

/** Deploys, releases, and tasks closed done with a check as evidence. */
export function shipsFrom(
  events: readonly RecordEvent[],
  closedTasks: readonly RecordLoop[],
): Ship[] {
  const checkIds = new Set(
    events.filter((e) => e.kind === "check").map((e) => e.id),
  );
  const ships: Ship[] = events
    .filter(
      (event): event is RecordEvent & { kind: "deploy" | "release" } =>
        event.kind === "deploy" || event.kind === "release",
    )
    .map((event) => ({
      eventId: event.id,
      kind: event.kind,
      title: event.title,
      at: event.at,
      by: event.actor.kind === "agent" ? event.actor.label : null,
    }));
  for (const loop of closedTasks) {
    if (
      loop.kind === "task" &&
      loop.outcome === "done" &&
      loop.closedAt &&
      !loop.run &&
      loop.evidence.some((id) => checkIds.has(id))
    ) {
      ships.push({
        eventId: loop.id,
        kind: "task",
        title: loop.title,
        at: loop.closedAt,
        by: loop.closedBy?.kind === "agent" ? loop.closedBy.label : null,
      });
    }
  }
  return ships.sort((a, b) => a.at.localeCompare(b.at));
}

interface Reading {
  readonly name: string;
  readonly unit: string;
  readonly value: number;
  readonly at: string;
}

function readings(events: readonly RecordEvent[]): Reading[] {
  return events.flatMap((event) => {
    const data =
      event.kind === "measure"
        ? measureDataSchema.safeParse(event.data).data
        : event.kind === "reading"
          ? readingDataSchema.safeParse(event.data).data
          : undefined;
    return data
      ? [{ name: data.name, unit: data.unit, value: data.value, at: event.at }]
      : [];
  });
}

function lastIn(
  points: readonly { at: string }[],
  from: number,
  to: number,
): number {
  let best = -1;
  points.forEach((point, index) => {
    const at = Date.parse(point.at);
    if (
      at >= from &&
      at < to &&
      (best < 0 || point.at >= (points[best]?.at ?? ""))
    ) {
      best = index;
    }
  });
  return best;
}

function dayOf(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/** How big a move was: the largest relative change, plus checks that got better and serious work that went down. */
export function sizeOf(
  outcome: Pick<RecordOutcome, "measures" | "checks" | "serious">,
): number {
  const RANK = { fail: 0, warn: 1, pass: 2 } as const;
  const measures = outcome.measures.map((m) =>
    m.delta === null || !m.before
      ? 0
      : Math.abs(m.delta) / Math.max(Math.abs(m.before.value), 1),
  );
  const checks = outcome.checks.filter(
    (c) => RANK[c.after] > RANK[c.before],
  ).length;
  const { before, after } = outcome.serious;
  const serious =
    before !== null && after !== null && before > after
      ? (before - after) / Math.max(before, 1)
      : 0;
  return (
    Math.round(
      (Math.max(0, ...measures) + checks * 0.25 + serious * 0.5) * 1000,
    ) / 1000
  );
}

export function outcomeOf(input: {
  readonly project: Pick<
    RecordProject,
    "id" | "name" | "memberIds" | "groups" | "shareOutcomes"
  >;
  readonly stage: RecordStage;
  readonly ship: Ship;
  readonly events: readonly RecordEvent[];
  readonly trend: readonly TrendDay[];
  readonly now: Date;
}): RecordOutcome {
  const windowMs = OUTCOME_WINDOW_DAYS * DAY;
  const shipAt = Date.parse(input.ship.at);
  const afterEnd = shipAt + windowMs;
  const all = readings(input.events);
  const names = [...new Set(all.map((r) => r.name))].sort();
  const measures = names.flatMap((name) => {
    const series = all.filter((r) => r.name === name);
    const before = series[lastIn(series, shipAt - windowMs, shipAt)];
    const after = series[lastIn(series, shipAt, afterEnd + 1)];
    if (!before && !after) {
      return [];
    }
    return [
      {
        name,
        unit: (after ?? before)?.unit ?? "",
        before: before ? { value: before.value, at: before.at } : null,
        after: after ? { value: after.value, at: after.at } : null,
        delta:
          before && after
            ? Math.round((after.value - before.value) * 1000) / 1000
            : null,
      },
    ];
  });
  const checkEvents = input.events.flatMap((event) => {
    const data =
      event.kind === "check"
        ? checkDataSchema.safeParse(event.data).data
        : null;
    return data && !data.simulated
      ? [{ name: data.name, result: data.result, at: event.at }]
      : [];
  });
  const checkNames = [...new Set(checkEvents.map((c) => c.name))].sort();
  const checks = checkNames.flatMap((name) => {
    const series = checkEvents.filter((c) => c.name === name);
    // A check is rarely rerun daily: its last result any time before counts.
    const before = series[lastIn(series, 0, shipAt)];
    const after = series[lastIn(series, shipAt, afterEnd + 1)];
    return before && after && before.result !== after.result
      ? [{ name, before: before.result, after: after.result }]
      : [];
  });
  const settled = input.now.getTime() >= afterEnd;
  const dayBefore = dayOf(shipAt - DAY);
  const dayAfter = dayOf(Math.min(afterEnd, input.now.getTime()));
  const seriousOn = (day: string, latest: boolean) => {
    const days = input.trend.filter((d) =>
      latest ? d.day <= day : d.day === day,
    );
    return days.at(-1)?.serious ?? null;
  };
  const serious = {
    before: seriousOn(dayBefore, true),
    after: input.trend.some((d) => d.day > dayOf(shipAt))
      ? seriousOn(dayAfter, true)
      : null,
  };
  const base = { measures, checks, serious };
  return {
    id: `${input.project.id}_${input.ship.eventId}`,
    projectId: input.project.id,
    projectName: input.project.name,
    memberIds: [...input.project.memberIds],
    stage: input.stage,
    groups: [...input.project.groups],
    shared: input.project.shareOutcomes,
    ship: {
      eventId: input.ship.eventId,
      kind: input.ship.kind,
      title: input.ship.title.slice(0, 280),
      at: input.ship.at,
      by: input.ship.by,
    },
    windowDays: OUTCOME_WINDOW_DAYS,
    settled,
    ...base,
    size: sizeOf(base),
    computedAt: input.now.toISOString(),
  };
}

/**
 * Events read newest first, a page at a time, down to `since` or until the
 * page budget runs out. `coveredFrom` is the oldest instant every event at or
 * after it was read (null when everything back to `since` was): a busy
 * project loses its oldest ships, never the readings after its newest ones.
 */
export async function readNewestFirst<
  Event extends { readonly at: string },
  Cursor,
>(
  fetchPage: (
    after: Cursor | null,
    size: number,
  ) => Promise<{
    readonly events: readonly Event[];
    readonly cursor: Cursor | null;
  }>,
  budget: { readonly pageSize: number; readonly maxPages: number },
): Promise<{ readonly events: Event[]; readonly coveredFrom: string | null }> {
  const events: Event[] = [];
  let cursor: Cursor | null = null;
  for (let page = 0; page < budget.maxPages; page += 1) {
    const next = await fetchPage(cursor, budget.pageSize);
    events.push(...next.events);
    // The reader returns no cursor once a page comes back short.
    if (next.cursor === null) {
      return { events, coveredFrom: null };
    }
    cursor = next.cursor;
  }
  // The oldest event read may share its instant with ones not read yet.
  const oldest = events.reduce<string | null>(
    (min, event) => (min === null || event.at < min ? event.at : min),
    null,
  );
  return {
    events: events.filter((event) => oldest === null || event.at > oldest),
    coveredFrom: oldest,
  };
}

/**
 * Ships whose whole window was read: the week before (so "before" is the
 * real last reading) and the week after (so "after" is too). An outcome
 * outside what was read is left alone, never computed from half its readings.
 */
export function shipsInCoverage(
  ships: readonly Ship[],
  coveredFrom: string | null,
): Ship[] {
  if (coveredFrom === null) {
    return [...ships];
  }
  const from = Date.parse(coveredFrom);
  return ships.filter(
    (ship) => Date.parse(ship.at) - OUTCOME_WINDOW_DAYS * DAY > from,
  );
}

/** True when nothing but the time it was computed changed. */
export function sameOutcome(a: RecordOutcome, b: RecordOutcome): boolean {
  const { computedAt: _a, ...left } = a;
  const { computedAt: _b, ...right } = b;
  return JSON.stringify(left) === JSON.stringify(right);
}

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? (sorted[middle] ?? 0)
    : ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2;
}

/** Whose pool it is: their own projects never count toward what they read. */
export interface PoolReader {
  /** Projects the reader is a member of now. */
  readonly projectIds: ReadonlySet<string>;
  /** Also drops outcomes whose member copy names them (left since). */
  readonly principalId: string;
}

/**
 * The pool other builders read: settled ships from projects whose owners
 * share, grouped by stage, ship kind and the kind of number. Carries no name,
 * id, title, date or raw value.
 *
 * Small-cell rules, all counted after the reader's own projects are taken out
 * (otherwise a reader with two ships of their own could back out a third
 * project's single ship from the median):
 * - a ship counts once per line, its change the median of its measures there;
 * - a line needs at least POOL_MINIMUM ships from at least two projects;
 * - when one project holds more than half a line's ships, the median mostly
 *   describes that project, so the line needs at least two other projects
 *   contributing as well.
 */
export function poolOf(
  outcomes: readonly RecordOutcome[],
  reader: PoolReader,
): PooledOutcome[] {
  const groups = new Map<
    string,
    {
      readonly line: Pick<PooledOutcome, "stage" | "shipKind" | "category">;
      /** One entry per ship: every change its measures in this line saw. */
      readonly ships: Map<string, { project: string; changes: number[] }>;
    }
  >();
  for (const outcome of outcomes) {
    if (
      !outcome.settled ||
      !outcome.shared ||
      reader.projectIds.has(outcome.projectId) ||
      outcome.memberIds.includes(reader.principalId)
    ) {
      continue;
    }
    for (const measure of outcome.measures) {
      const category = measureCategory(measure.name);
      if (
        !category ||
        measure.delta === null ||
        !measure.before ||
        measure.before.value === 0
      ) {
        continue;
      }
      const key = `${outcome.stage}|${outcome.ship.kind}|${category}`;
      const group = groups.get(key) ?? {
        line: { stage: outcome.stage, shipKind: outcome.ship.kind, category },
        ships: new Map<string, { project: string; changes: number[] }>(),
      };
      const shipKey = `${outcome.projectId}|${outcome.ship.eventId}`;
      const ship = group.ships.get(shipKey) ?? {
        project: outcome.projectId,
        changes: [],
      };
      ship.changes.push((measure.delta / Math.abs(measure.before.value)) * 100);
      group.ships.set(shipKey, ship);
      groups.set(key, group);
    }
  }
  return [...groups.values()]
    .flatMap((group) => {
      const ships = [...group.ships.values()];
      const perProject = new Map<string, number>();
      for (const ship of ships) {
        perProject.set(ship.project, (perProject.get(ship.project) ?? 0) + 1);
      }
      const largest = Math.max(0, ...perProject.values());
      const projectsNeeded = largest * 2 > ships.length ? 3 : 2;
      if (ships.length < POOL_MINIMUM || perProject.size < projectsNeeded) {
        return [];
      }
      const changes = ships.map((ship) => median(ship.changes));
      return [
        {
          ...group.line,
          ships: ships.length,
          rose: changes.filter((change) => change > 0).length,
          medianChange: Math.round(median(changes) / 5) * 5 || 0,
        },
      ];
    })
    .sort((a, b) => b.ships - a.ships);
}
