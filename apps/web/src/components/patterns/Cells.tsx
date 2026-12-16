/**
 * Cells - one way to draw a number on a board (12/16). Every value is mono,
 * tabular and plain ink; a cell asks for attention itself, in warn ink, only
 * when its own value crosses the line its caller names. A page never colours
 * a value: it passes `attention`. No rings, icons or floors: a number is
 * text, a share of usual is one bar with a tick.
 */

import type { CSSProperties, ReactNode } from "react";

import styles from "./Cells.module.css";

import { Face, type FacePerson } from "@/components/ui/Face";

/** A number with its unit: "4 days", "12", "0.8×". */
export function Metric({
  value,
  unit,
  attention = false,
  label,
  words = false,
}: {
  value: ReactNode;
  /** A state in words ("At risk"), set like the text around it, not mono. */
  words?: boolean;
  unit?: string | undefined;
  /** Past its line: drawn in warn ink. */
  attention?: boolean;
  /** Read instead of the drawn text when the text alone is unclear. */
  label?: string | undefined;
}) {
  return (
    <span
      className={styles["metric"]}
      data-attention={attention ? "" : undefined}
      data-words={words ? "" : undefined}
      aria-label={label}
    >
      <span className={styles["value"]}>{value}</span>
      {unit ? <span className={styles["unit"]}>{unit}</span> : null}
    </span>
  );
}

/** A value its sources can't give: a dash, with what would fill it said aloud. */
export function NoValue({ why }: { why: string }) {
  return (
    <span className={styles["none"]}>
      <span aria-hidden>–</span>
      <span className="sr-only">{why}</span>
    </span>
  );
}

/** Whole days as words: "today", "1 day", "4 days". */
export function ageWords(days: number): string {
  if (days <= 0) {
    return "today";
  }
  return days === 1 ? "1 day" : `${days} days`;
}

/** How long something has waited; past `after` days it asks for attention. */
export function Age({ days, after }: { days: number; after: number }) {
  return <Metric value={ageWords(days)} attention={days >= after} />;
}

/** Whose move it is: "You", or a face and a name. */
export function Turn({
  person,
  you = false,
  agent = false,
}: {
  person: FacePerson | null;
  you?: boolean;
  /** An agent holds it: its name, said as an agent's. */
  agent?: boolean;
}) {
  return (
    <span className={styles["turn"]} data-you={you ? "" : undefined}>
      {person && !you ? <Face person={person} size={18} /> : null}
      <span className={styles["turnName"]}>
        {you ? "You" : (person?.name ?? "Someone")}
      </span>
      {agent ? <span className="sr-only">, an agent</span> : null}
    </span>
  );
}

/** Up to `max` faces, overlapped, then "+2". The names are read aloud. */
export function FacePile({
  people,
  max = 3,
}: {
  people: readonly FacePerson[];
  max?: number;
}) {
  if (!people.length) {
    return null;
  }
  const shown = people.slice(0, max);
  const rest = people.length - shown.length;
  return (
    <span
      className={styles["pile"]}
      role="img"
      aria-label={people.map((person) => person.name).join(", ")}
    >
      {shown.map((person) => (
        <Face key={person.name} person={person} size={18} />
      ))}
      {rest > 0 ? <span className={styles["more"]}>+{rest}</span> : null}
    </span>
  );
}

/**
 * A share of usual as one bar with a tick at usual (1). The bar stops at
 * twice usual; under `low` it asks for attention. The value is printed
 * beside it, so the bar never has to be read alone.
 */
export function BulletBar({
  value,
  low,
  label,
}: {
  value: number;
  low: number;
  label: string;
}) {
  const share = Math.min(Math.max(value, 0), 2) / 2;
  return (
    <span
      className={styles["bullet"]}
      data-attention={value < low ? "" : undefined}
    >
      <span className={styles["track"]} aria-hidden>
        <span
          className={styles["bar"]}
          style={{ "--share": share } as CSSProperties}
        />
        <span className={styles["tick"]} />
      </span>
      <Metric value={`${value.toFixed(1)}×`} label={label} />
    </span>
  );
}

/** A count this week, and the change from last week in quiet ink. */
export function WeekMetric({
  week,
  before,
  unit,
}: {
  week: number;
  before: number;
  unit: string;
}) {
  const change = week - before;
  return (
    <span className={styles["weekly"]}>
      <Metric value={week.toLocaleString("en-US")} unit={unit} />
      {change ? (
        <span className={styles["change"]}>
          {change > 0 ? "+" : "−"}
          {Math.abs(change).toLocaleString("en-US")}
        </span>
      ) : null}
    </span>
  );
}
