"use client";

import styles from "./ProjectsTable.module.css";
import { times, weekWord } from "./words";

import {
  Age,
  BulletBar,
  DayDots,
  Metric,
  NoValue,
  Steps,
  Turn,
  WeekMetric,
} from "@/components/patterns/Cells";
import { WeekBars } from "@/components/patterns/Chart";
import { checkedAgo } from "@/components/patterns/CheckedAgo";
import { EvidenceTip, stageWord } from "@/components/patterns/Instrument";
import type { FacePerson } from "@/components/ui/Face";
import { initials as initialsOf } from "@/components/ui/initials";
import type { YourProject } from "@/profile/public/record/ownerActions";
import { boardCells, PACE_LOW, UNSHIPPED_AFTER } from "@/projectRecord/board";
import { nextStageOf } from "@/projectRecord/nextStage";
import { ESCALATE_DAYS, type QueueItem } from "@/projectRecord/queue";
import type { ProjectReadings } from "@/projectRecord/readings";

// A Projects row's cells (12/18, the dense board): where it stands toward its
// next Stage, how the last week and the last twelve went, and whose move it
// is, each from the project's own readings. Breakdowns open in Peek.

export interface BoardColumn {
  readonly key:
    | "goal"
    | "week"
    | "weeks"
    | "pace"
    | "shipped"
    | "people"
    | "sales"
    | "next"
    | "checked";
  readonly label: string;
  readonly unit: string;
  readonly width?: number;
}

const ALL_COLUMNS: readonly BoardColumn[] = [
  { key: "goal", label: "Goal", unit: "to next Stage", width: 26 },
  { key: "week", label: "7 days", unit: "progress", width: 20 },
  // The one column without a width: it takes the room a wide screen gives.
  { key: "weeks", label: "12 weeks", unit: "days a week" },
  { key: "pace", label: "Pace", unit: "vs. usual", width: 30 },
  { key: "shipped", label: "Shipped", unit: "last live", width: 22 },
  { key: "people", label: "People", unit: "this week", width: 22 },
  { key: "sales", label: "Sales", unit: "days", width: 20 },
  { key: "next", label: "Next move", unit: "whose, how long", width: 32 },
  { key: "checked", label: "Checked", unit: "sources read", width: 24 },
];

/** What a private source (Plausible, Stripe) reads: never in a team's view. */
const PRIVATE: ReadonlySet<BoardColumn["key"]> = new Set(["people", "sales"]);

/**
 * The columns for an audience. A team's view never shows what private
 * sources read: their table never has (readings.ts).
 */
export function boardColumns(team: boolean): readonly BoardColumn[] {
  return team
    ? ALL_COLUMNS.filter((column) => !PRIVATE.has(column.key))
    : ALL_COLUMNS;
}

/** Whose move the project's first queue item is, and how long it has sat. */
export function NextMove({
  next,
  people,
}: {
  next: QueueItem | null;
  /** The project's people, for the holder's face. */
  people: readonly FacePerson[];
}) {
  if (!next) {
    return <NoValue why="Nothing waiting" />;
  }
  const you = next.holder.kind === "you";
  const name =
    next.holder.kind === "person"
      ? next.holder.name
      : next.holder.kind === "agent"
        ? next.holder.label
        : "You";
  return (
    <span className={styles["nextCell"]}>
      <Turn
        you={you}
        agent={next.holder.kind === "agent"}
        person={
          you
            ? null
            : (people.find((person) => person.name === name) ?? {
                name,
                initials: initialsOf(name),
                photo: null,
              })
        }
      />
      {next.ageDays !== null ? (
        <Age days={next.ageDays} after={ESCALATE_DAYS} />
      ) : null}
    </span>
  );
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

/** A row chart's height: it sits inside a 36px row. */
const CHART = 20;

/** One cell's content, by column. */
export function BoardCell({
  column,
  item,
  r,
  next,
  people,
}: {
  column: BoardColumn["key"];
  item: YourProject;
  r: ProjectReadings;
  next: QueueItem | null;
  people: readonly FacePerson[];
}) {
  const cells = boardCells(r);
  switch (column) {
    case "goal":
      return <Goal item={item} r={r} />;
    case "week": {
      if (!r.reports.progress) {
        return <NoValue why="Nothing connected counts progress" />;
      }
      const days = r.measures.days.slice(-7);
      return (
        <DayDots
          days={days}
          label={`${days.filter(Boolean).length} of the last 7 days had progress`}
        />
      );
    }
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
            height={CHART}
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
    case "pace":
      return cells.pace === null ? (
        <NoValue why="Too early to tell" />
      ) : (
        <BulletBar
          value={cells.pace}
          low={PACE_LOW}
          label={`${cells.pace.toFixed(1)} times your usual pace`}
        />
      );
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
    case "next":
      return <NextMove next={next} people={people} />;
    case "checked":
      return r.checkedAt ? (
        <span className={styles["checkedCell"]}>
          {checkedAgo(new Date(r.checkedAt), Date.now(), true)}
        </span>
      ) : (
        <NoValue why="No source read yet" />
      );
  }
}
