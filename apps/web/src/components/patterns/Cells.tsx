/**
 * Cells - one way to draw a number on a board (12/16). Every value is mono,
 * tabular and plain ink; a cell asks for attention itself, in warn ink, only
 * when its own value crosses the line its caller names. A page never colours
 * a value: it passes `attention`. No rings, icons or floors: a number is
 * text, a share of usual is one bar with a tick, the last week is a square a
 * day, and steps toward a goal are one segment each.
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

/** The last days, oldest first: a square a day, filled on the days it happened. */
export function DayDots({
  days,
  label,
}: {
  days: readonly number[];
  /** Read aloud: "4 of the last 7 days had progress". */
  label: string;
}) {
  return (
    <span className={styles["dots"]} role="img" aria-label={label}>
      {days.map((n, day) => (
        <span key={day} data-on={n > 0 ? "" : undefined} />
      ))}
    </span>
  );
}

/** Steps toward a goal: a segment a step, filled when done, then "1/2". */
export function Steps({
  done,
  label,
}: {
  /** One entry per step, in order. */
  done: readonly boolean[];
  label: string;
}) {
  return (
    <span className={styles["steps"]} aria-label={label}>
      <span className={styles["segments"]} aria-hidden>
        {done.map((step, index) => (
          <span key={index} data-on={step ? "" : undefined} />
        ))}
      </span>
      <span className={styles["count"]} aria-hidden>
        {done.filter(Boolean).length}/{done.length}
      </span>
    </span>
  );
}

/**
 * How a set of records splits across named parts, as one bar: a segment per
 * part, as wide as its share, with each part's name and count under it.
 */
export function Spread({
  parts,
  label,
}: {
  parts: readonly { key: string; word: string; count: number }[];
  label: string;
}) {
  const shown = parts.filter((part) => part.count > 0);
  return (
    <span className={styles["spread"]} role="img" aria-label={label}>
      <span className={styles["spreadBar"]}>
        {shown.map((part) => (
          <span
            key={part.key}
            data-part={part.key}
            style={{ "--share": part.count } as CSSProperties}
          />
        ))}
      </span>
      <span className={styles["spreadWords"]}>
        {shown.map((part) => (
          <span
            key={part.key}
            style={{ "--share": part.count } as CSSProperties}
          >
            {part.word} <span className={styles["count"]}>{part.count}</span>
          </span>
        ))}
      </span>
    </span>
  );
}
