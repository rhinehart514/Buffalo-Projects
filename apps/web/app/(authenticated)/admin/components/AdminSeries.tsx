import type { CSSProperties } from "react";

import { cn } from "@/lib/utils";

/** Oldest first, whatever order the read returned. */
export function byDateAscending<T extends { date: string }>(
  rows: readonly T[],
): T[] {
  return [...rows].sort((left, right) => left.date.localeCompare(right.date));
}

export interface SeriesPoint {
  /** What the bar is, said in full: "Nov 20". */
  readonly label: string;
  readonly value: number;
  /** A point to check before trusting it, drawn in the warning colour. */
  readonly flagged?: boolean;
}

/**
 * A small labelled bar strip for a series the data already holds (clicks by
 * day, reports by day, joins by week). Never drawn from one point, never
 * extended past what was measured. The caption says the series in words and
 * a hidden list says every bar, so it reads without the picture.
 */
export function AdminSeries({
  points,
  caption,
  unit,
  per = "day",
  empty,
  className,
}: {
  points: readonly SeriesPoint[];
  /** One line under the bars: what the strip shows. */
  caption: string;
  /** Singular and plural of what one bar counts: ["click", "clicks"]. */
  unit: readonly [one: string, many: string];
  /** What one bar spans. */
  per?: "day" | "week";
  /** Said instead of a flat strip when every bar is zero: what moves it. */
  empty: string;
  className?: string;
}) {
  if (points.length < 2) {
    return null;
  }
  const peak = Math.max(...points.map((point) => point.value));
  if (peak === 0) {
    return (
      <p className={cn("font-sans text-body text-ink-3", className)}>{empty}</p>
    );
  }
  const say = (value: number) =>
    `${value.toLocaleString("en-US")} ${value === 1 ? unit[0] : unit[1]}`;
  const first = points[0]!;
  const last = points.at(-1)!;
  return (
    <figure className={cn("min-w-0 font-sans", className)}>
      <div aria-hidden="true" className="flex h-12 items-end gap-px">
        {points.map((point) => (
          <span
            key={point.label}
            className={cn(
              "min-w-0 flex-1 rounded-t-sm",
              point.value === 0
                ? "h-px bg-heat-0"
                : point.flagged
                  ? "bg-warn"
                  : "bg-heat-3",
            )}
            style={
              point.value === 0
                ? undefined
                : ({
                    height: `${Math.max(8, (point.value / peak) * 100)}%`,
                  } satisfies CSSProperties)
            }
          />
        ))}
      </div>
      <div
        aria-hidden="true"
        className="mt-1 flex justify-between text-meta text-ink-3 tabular-nums"
      >
        <span>{first.label}</span>
        <span>{last.label}</span>
      </div>
      <figcaption className="mt-1 text-meta text-ink-2 tabular-nums">
        {caption}
        {`; most in one ${per}: ${say(peak)}.`}
      </figcaption>
      <ul className="sr-only">
        {points.map((point) => (
          <li key={point.label}>
            {point.label}: {say(point.value)}
            {point.flagged ? ", flagged" : ""}
          </li>
        ))}
      </ul>
    </figure>
  );
}
