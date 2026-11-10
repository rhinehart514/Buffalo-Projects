import type { ReactNode } from "react";

import {
  calendarMarks,
  skylineMarks,
  stackMarks,
  unitMarks,
  type SkylineOptions,
  type StackOptions,
  type UnitOptions,
} from "./markGeometry";
import styles from "./RecordMarks.module.css";

import { cn } from "@/lib/utils";

interface MarkProps {
  /** What the drawing says, in a sentence. Read aloud in place of the squares. */
  readonly label: string;
  readonly className?: string;
}

function Drawing({
  label,
  className,
  width,
  height,
  children,
}: MarkProps & {
  width: number;
  height: number;
  children: ReactNode;
}) {
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${width} ${height}`}
      className={cn(styles["drawing"], className)}
    >
      {children}
    </svg>
  );
}

/** One square per counted thing, stacked by day, latest days in blue. */
export function StackChart({
  series,
  label,
  className,
  ...options
}: MarkProps & StackOptions & { series: readonly number[] }) {
  const marks = stackMarks(series, options);
  return (
    <Drawing {...marks} label={label} className={className}>
      <path d={marks.baseline} className={styles["faint"]} />
      <path d={marks.earlier} className={styles["solid"]} />
      <path d={marks.latest} className={styles["latest"]} />
    </Drawing>
  );
}

const TONE_CLASSES = ["tone0", "tone1", "tone2", "tone3"] as const;

/** A square per day and a row per week, comparable between projects. */
export function CalendarChart({
  series,
  width,
  label,
  className,
}: MarkProps & { series: readonly number[]; width: number }) {
  const marks = calendarMarks(series, width);
  return (
    <Drawing {...marks} label={label} className={className}>
      {marks.tones.map((path, tone) => (
        <path
          key={TONE_CLASSES[tone]}
          d={path}
          className={styles[TONE_CLASSES[tone] ?? "tone0"]}
        />
      ))}
    </Drawing>
  );
}

/** A long series as the ground of a surface. */
export function Skyline({
  series,
  label,
  className,
  ...options
}: MarkProps & SkylineOptions & { series: readonly number[] }) {
  const marks = skylineMarks(series, options);
  return (
    <Drawing {...marks} label={label} className={className}>
      <path d={marks.ground} className={styles["faint"]} />
      <path d={marks.earlier} className={styles["solid"]} />
      <path d={marks.latest} className={styles["latest"]} />
    </Drawing>
  );
}

/** A fixed set of squares with some filled: a goal, a fit, a run of days. */
export function UnitGrid({
  total,
  filled,
  label,
  className,
  emphasis = "ink",
  ...options
}: MarkProps &
  UnitOptions & {
    total: number;
    filled: number;
    emphasis?: "ink" | "signal";
  }) {
  const marks = unitMarks(total, filled, options);
  return (
    <Drawing {...marks} label={label} className={className}>
      <path d={marks.empty} className={styles["tone0"]} />
      <path
        d={marks.filled}
        className={styles[emphasis === "signal" ? "latest" : "solid"]}
      />
    </Drawing>
  );
}
