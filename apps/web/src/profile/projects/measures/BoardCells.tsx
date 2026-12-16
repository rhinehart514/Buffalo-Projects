"use client";

import styles from "./ProjectsTable.module.css";

import {
  Age,
  BulletBar,
  Metric,
  NoValue,
  Turn,
  WeekMetric,
} from "@/components/patterns/Cells";
import type { FacePerson } from "@/components/ui/Face";
import { initials as initialsOf } from "@/components/ui/initials";
import {
  boardCells,
  HEALTH_WORDS,
  PACE_LOW,
  QUIET_SOON,
  UNSHIPPED_AFTER,
} from "@/projectRecord/board";
import { ESCALATE_DAYS, type QueueItem } from "@/projectRecord/queue";
import type { ProjectReadings } from "@/projectRecord/readings";

// A Projects row's cells (12/16): what to do next, each from the project's
// own readings, drawn only with Cells. Breakdowns open in Peek.

export interface BoardColumn {
  readonly key: "next" | "unshipped" | "quiet" | "pace" | "outcome" | "health";
  readonly label: string;
  readonly unit: string;
}

const ALL_COLUMNS: readonly BoardColumn[] = [
  { key: "next", label: "Next move", unit: "whose, how long" },
  { key: "unshipped", label: "Unshipped", unit: "work days since live" },
  { key: "quiet", label: "Goes quiet", unit: "in days" },
  { key: "pace", label: "Pace", unit: "vs. your usual" },
  { key: "outcome", label: "People / $", unit: "this week" },
  { key: "health", label: "Health", unit: "weakest part" },
];

/**
 * The columns for an audience. A team's view never shows what private
 * sources (Plausible, Stripe) read: their table never has (readings.ts).
 */
export function boardColumns(team: boolean): readonly BoardColumn[] {
  return team
    ? ALL_COLUMNS.filter((column) => column.key !== "outcome")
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

/** One cell's content, by column. */
export function BoardCell({
  column,
  r,
  next,
  people,
}: {
  column: BoardColumn["key"];
  r: ProjectReadings;
  next: QueueItem | null;
  people: readonly FacePerson[];
}) {
  const cells = boardCells(r);
  switch (column) {
    case "next":
      return <NextMove next={next} people={people} />;
    case "unshipped":
      return cells.unshipped === null ? (
        <NoValue why="Nothing connected says what went live: a deploy source or releases would" />
      ) : (
        <Metric
          value={cells.unshipped}
          unit={cells.unshipped === 1 ? "day" : "days"}
          attention={cells.unshipped >= UNSHIPPED_AFTER}
        />
      );
    case "quiet":
      return cells.toQuiet === null ? (
        <NoValue why="Nothing connected counts progress" />
      ) : cells.toQuiet === 0 ? (
        <Metric
          value="Quiet"
          unit={
            cells.sinceProgress === null
              ? undefined
              : `${cells.sinceProgress} days`
          }
          attention
        />
      ) : (
        <Metric
          value={cells.toQuiet}
          unit={cells.toQuiet === 1 ? "day" : "days"}
          attention={cells.toQuiet <= QUIET_SOON}
        />
      );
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
    case "outcome":
      return cells.reached || cells.sold ? (
        <span className={styles["outcomeCell"]}>
          {cells.reached ? (
            <WeekMetric {...cells.reached} unit="people" />
          ) : null}
          {cells.sold ? <WeekMetric {...cells.sold} unit="sale days" /> : null}
        </span>
      ) : (
        <NoValue why="No Plausible or Stripe connected" />
      );
    case "health":
      return (
        <span className={styles["healthCell"]}>
          <Metric
            words
            value={HEALTH_WORDS[cells.health.state]}
            attention={cells.health.state === "off-track"}
          />
          {cells.health.weakest && cells.health.state !== "on-track" ? (
            <span className={styles["healthWeak"]}>{cells.health.weakest}</span>
          ) : null}
        </span>
      );
  }
}
