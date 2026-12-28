"use client";

import type { SourceKind } from "@buffalo/schema";

import styles from "./ProjectsTable.module.css";
import { times, weekWord } from "./words";

import {
  Metric,
  NoValue,
  Steps,
  WeekMetric,
} from "@/components/patterns/Cells";
import { WeekBars } from "@/components/patterns/Chart";
import { checkedAgo } from "@/components/patterns/CheckedAgo";
import { EvidenceTip, stageWord } from "@/components/patterns/Instrument";
import type { YourProject } from "@/profile/public/record/ownerActions";
import { boardCells, UNSHIPPED_AFTER } from "@/projectRecord/board";
import { nextStageOf } from "@/projectRecord/nextStage";
import type { ProjectReadings } from "@/projectRecord/readings";

// What a project's tile says (each part follows its source): how the last twelve
// weeks went, the newest thing a source wrote, when it last went live, what
// funding is open to it and what stands before its next Stage, each from the
// project's own readings. People and Sales show only once a project
// in view has the source that counts them. Breakdowns open in Peek.

export interface BoardColumn {
  readonly key:
    | "weeks"
    | "latest"
    | "shipped"
    | "people"
    | "sales"
    | "funding"
    | "goal";
  readonly label: string;
}

const ALL_COLUMNS: readonly BoardColumn[] = [
  { key: "weeks", label: "Last 12 weeks" },
  { key: "latest", label: "Latest" },
  { key: "shipped", label: "Went live" },
  { key: "people", label: "People this week" },
  { key: "sales", label: "Days with sales" },
  { key: "funding", label: "Money open to it" },
  { key: "goal", label: "To the next Stage" },
];

/** Each set of columns drawn so far, by its keys. */
const DRAWN = new Map<string, readonly BoardColumn[]>();

/** The kind of source a column needs before it is drawn at all. */
const NEEDS: Partial<Record<BoardColumn["key"], SourceKind>> = {
  people: "analytics",
  sales: "payments",
};

/**
 * The columns for the projects in view: one a source feeds appears once any
 * of them has that source, so a key pasted on Sources adds its column here.
 * A team's view never shows what private sources read: their table never
 * has (readings.ts).
 */
export function boardColumns(
  team: boolean,
  inView: readonly ProjectReadings[],
): readonly BoardColumn[] {
  const shown = ALL_COLUMNS.filter((column) => {
    const needs = NEEDS[column.key];
    if (needs) {
      return !team && inView.some((r) => r.connected.includes(needs));
    }
    return column.key !== "funding" || inView.some((r) => r.health.funding);
  });
  // The same columns are the same list, so a reading landing on one row
  // leaves the others as they are.
  const key = shown.map((column) => column.key).join();
  const held = DRAWN.get(key) ?? shown;
  DRAWN.set(key, held);
  return held;
}

/** When a row's newest evidence was written, in its cell's words. */
export function latestWhen(r: ProjectReadings | undefined): string | null {
  const newest = r?.evidence.all.newest[0];
  return newest ? checkedAgo(new Date(newest.at), Date.now(), true) : null;
}

/** Steps done toward the next Stage; the steps themselves open from it. */
function Goal({ item, r }: { item: YourProject; r: ProjectReadings }) {
  const goal = nextStageOf(
    item.project,
    item.project.stage,
    r.connected.map((kind) => ({ kind })),
  );
  if (!goal) {
    return <NoValue why="At the last Stage" />;
  }
  const to = stageWord(goal.to);
  const done = goal.items.filter((step) => step.done).length;
  const label = `${done} of ${goal.items.length} toward ${to}`;
  return (
    <EvidenceTip
      label={`${label}: the steps`}
      value={<Steps done={goal.items.map((step) => step.done)} label={label} />}
    >
      <p className={styles["goalHead"]}>To {to}</p>
      <ul className={styles["goalSteps"]}>
        {goal.items.map((step) => (
          <li key={step.label} data-done={step.done ? "" : undefined}>
            {step.label}
            <span className="sr-only">{step.done ? ", done" : ", open"}</span>
          </li>
        ))}
      </ul>
    </EvidenceTip>
  );
}

/** The weeks' height on a tile. */
const CHART = 48;

/** One cell's content, by column. */
export function BoardCell({
  column,
  item,
  r,
  when = null,
  height = CHART,
}: {
  column: BoardColumn["key"];
  item: YourProject;
  r: ProjectReadings;
  /** `latestWhen`, for the Latest column. */
  when?: string | null;
  /** The weeks' height, where they stand on one line. */
  height?: number;
}) {
  const cells = boardCells(r);
  switch (column) {
    case "goal":
      return <Goal item={item} r={r} />;
    case "weeks": {
      if (!r.reports.progress) {
        return <NoValue why="Nothing connected counts progress" />;
      }
      const made = r.measures.weekDays;
      const live = r.measures.happened.map((week) => week.live);
      return (
        <span className={styles["weeksCell"]}>
          <WeekBars
            label={`${item.project.name}: days with progress each week${r.reports.live ? ", and the days something went live" : ""}.`}
            values={r.reports.live ? live : made}
            behind={r.reports.live ? made : undefined}
            tone={r.reports.live ? "measure" : "base"}
            max={7}
            height={height}
            title={item.project.name}
            tip={(week) => ({
              when: weekWord(r.from, week),
              value: r.reports.live
                ? `${times(made[week] ?? 0, "day")} with progress · went live ${times(live[week] ?? 0, "day")}`
                : `${times(made[week] ?? 0, "day")} with progress`,
            })}
          />
        </span>
      );
    }
    case "latest": {
      const newest = r.evidence.all.newest[0];
      return newest ? (
        <span className={styles["latestCell"]}>
          <span className={styles["latestTitle"]}>{newest.title}</span>
          <span className={styles["latestWhen"]}>{when}</span>
        </span>
      ) : (
        <NoValue why="No source wrote anything in twelve weeks" />
      );
    }
    case "shipped":
      return cells.unshipped === null ? (
        <NoValue why="Nothing connected says what went live: a deploy source or releases would" />
      ) : cells.sinceLive === null ? (
        <Metric
          value="12+ wk"
          attention={cells.unshipped >= UNSHIPPED_AFTER}
          label="Nothing went live in twelve weeks"
        />
      ) : (
        <Metric
          value={cells.sinceLive === 0 ? "today" : `${cells.sinceLive}d ago`}
          attention={cells.unshipped >= UNSHIPPED_AFTER}
          label={`Went live ${cells.sinceLive === 0 ? "today" : `${times(cells.sinceLive, "day")} ago`}; ${times(cells.unshipped, "day")} of progress since`}
        />
      );
    case "people":
      return cells.reached ? (
        <WeekMetric {...cells.reached} unit="" />
      ) : (
        <NoValue why="No Plausible connected" />
      );
    case "sales":
      return cells.sold ? (
        <WeekMetric {...cells.sold} unit="" />
      ) : (
        <NoValue why="No Stripe connected" />
      );
    case "funding": {
      const funding = r.health.funding;
      return funding ? (
        <Metric
          value={funding.meets}
          label={`${times(funding.meets, "open program")} its facts meet; ${funding.unknown} more wait on an answer`}
        />
      ) : (
        <NoValue why="Funding isn’t counted for this project" />
      );
    }
  }
}
