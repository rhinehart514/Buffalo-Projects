/**
 * VelocityGraph — the time-spine work-velocity primitive.
 *
 * A GitHub-contribution-style activity heatmap, in the flat blue-accent
 * register. Encodes shipped-work density over time so a builder's record
 * reads as real, inspectable velocity — the open-source-ecosystem move.
 *
 * Time is the spine: columns are weeks (newest at the right), rows are
 * weekdays. Intensity buckets into five fixed levels so Tailwind keeps
 * every class through purge. Quiet and flat — no motion, no glow.
 */

import { cn } from "@/lib/utils";

export interface VelocityDay {
  /** ISO date (YYYY-MM-DD). */
  date: string;
  /** Activity count for the day (work entries, ships, pushes). */
  count: number;
  /** Optional pre-formatted hover title; overrides the default. */
  title?: string;
}

interface VelocityGraphProps {
  /** Daily activity, ordered oldest → newest. */
  data: VelocityDay[];
  /** Optional caption rendered above the grid. */
  caption?: string;
  /** Show the Less → More legend. Defaults to true. */
  legend?: boolean;
  /**
   * Intensity scale. "relative" buckets against the period's peak (good for
   * comparing a single builder's own rhythm); "absolute" uses fixed
   * thresholds (good for a stable ledger meaning across builders).
   */
  intensity?: "relative" | "absolute";
  className?: string;
}

// Five fixed levels — every class is literal so Tailwind's purge keeps it.
const LEVEL_CLASS = [
  "bg-muted/40 border border-border", // 0 — no activity
  "bg-success/25",
  "bg-success/45",
  "bg-success/70",
  "bg-success",
] as const;

/** Bucket a count into 0–4 against the period's peak. */
function relativeLevel(count: number, max: number): number {
  if (count <= 0 || max <= 0) {
    return 0;
  }
  const ratio = count / max;
  if (ratio > 0.75) {
    return 4;
  }
  if (ratio > 0.5) {
    return 3;
  }
  if (ratio > 0.25) {
    return 2;
  }
  return 1;
}

/** Bucket a count into 0–4 against fixed thresholds (ledger-stable). */
function absoluteLevel(count: number): number {
  if (count >= 8) {
    return 4;
  }
  if (count >= 4) {
    return 3;
  }
  if (count >= 2) {
    return 2;
  }
  if (count >= 1) {
    return 1;
  }
  return 0;
}

const WEEKDAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/**
 * Weekday (0=Sun) for a YYYY-MM-DD string, read in UTC so the column never
 * shifts by timezone. (Plain `new Date(iso).getDay()` rolls back a day for
 * any user west of UTC, misaligning the whole grid.)
 */
function weekdayOf(iso: string): number {
  const [y = 1970, m = 1, d = 1] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function VelocityGraph({
  data,
  caption,
  legend = true,
  intensity = "relative",
  className,
}: VelocityGraphProps) {
  const max = data.reduce((peak, day) => Math.max(peak, day.count), 0);

  // Pad leading empty cells so the first column aligns to the weekday of
  // the earliest entry — keeps the grid reading as a real calendar.
  const first = data[0];
  const leadOffset = first ? weekdayOf(first.date) : 0;
  const cells: (VelocityDay | null)[] = [
    ...Array.from({ length: leadOffset }, () => null),
    ...data,
  ];

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      {caption ? (
        <p className="text-[12px] leading-5 text-foreground-secondary">
          {caption}
        </p>
      ) : null}

      <div
        className="grid grid-flow-col grid-rows-7 gap-[3px]"
        role="img"
        aria-label={
          caption ?? `Work velocity over the last ${data.length} days`
        }
      >
        {cells.map((day, i) => {
          if (!day) {
            return <span key={`pad-${i}`} className="size-2.5" aria-hidden />;
          }
          const level =
            intensity === "absolute"
              ? absoluteLevel(day.count)
              : relativeLevel(day.count, max);
          const weekday = WEEKDAY[weekdayOf(day.date)];
          return (
            <span
              key={day.date}
              className={cn("size-2.5 rounded-[2px]", LEVEL_CLASS[level])}
              title={
                day.title ??
                `${day.date} (${weekday}) · ${day.count} ${
                  day.count === 1 ? "entry" : "entries"
                }`
              }
            />
          );
        })}
      </div>

      {legend ? (
        <div className="flex items-center gap-1.5 text-[10px] text-foreground-tertiary">
          <span>Less</span>
          {LEVEL_CLASS.map((cls, i) => (
            <span key={i} className={cn("size-2.5 rounded-[2px]", cls)} />
          ))}
          <span>More</span>
        </div>
      ) : null}
    </div>
  );
}
