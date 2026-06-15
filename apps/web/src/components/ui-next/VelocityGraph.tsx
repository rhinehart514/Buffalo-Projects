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
 *
 * Two registers:
 *  - compact (default): a dense grid, no axis labels — for rails and cards.
 *  - calendar: month + weekday axis labels and optional day selection — for
 *    a full-width "contributions" band. Opt in with showMonths /
 *    showWeekdays / onSelectDay; existing consumers keep the compact grid.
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
  /** Cell scale. "sm" (default) for rails/cards; "md" for the full band. */
  size?: "sm" | "md";
  /** Render Mon/Wed/Fri labels down the left edge (calendar register). */
  showWeekdays?: boolean;
  /** Render month labels across the top, aligned to week columns. */
  showMonths?: boolean;
  /** Make each day a button; fires with the day's ISO date. */
  onSelectDay?: (date: string) => void;
  /** ISO date of the currently selected day (ringed). */
  selectedDate?: string;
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
const MONTH = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/**
 * Weekday (0=Sun) for a YYYY-MM-DD string, read in UTC so the column never
 * shifts by timezone. (Plain `new Date(iso).getDay()` rolls back a day for
 * any user west of UTC, misaligning the whole grid.)
 */
function weekdayOf(iso: string): number {
  const [y = 1970, m = 1, d = 1] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

function monthOf(iso: string): number {
  const [, m = 1] = iso.split("-").map(Number);
  return m - 1;
}

function levelOf(
  count: number,
  max: number,
  intensity: "relative" | "absolute",
): number {
  return intensity === "absolute"
    ? absoluteLevel(count)
    : relativeLevel(count, max);
}

const CELL = {
  sm: { box: "size-2.5", gap: "gap-[3px]", radius: "rounded-[2px]" },
  md: { box: "size-3", gap: "gap-1", radius: "rounded-[3px]" },
} as const;

export function VelocityGraph({
  data,
  caption,
  legend = true,
  intensity = "relative",
  size = "sm",
  showWeekdays = false,
  showMonths = false,
  onSelectDay,
  selectedDate,
  className,
}: VelocityGraphProps) {
  const max = data.reduce((peak, day) => Math.max(peak, day.count), 0);
  const cell = CELL[size];
  const rich = showWeekdays || showMonths || Boolean(onSelectDay);

  const renderCell = (day: VelocityDay | null, key: string) => {
    if (!day) {
      return <span key={key} className={cell.box} aria-hidden />;
    }
    const level = levelOf(day.count, max, intensity);
    const weekday = WEEKDAY[weekdayOf(day.date)];
    const title =
      day.title ??
      `${day.date} (${weekday}) · ${day.count} ${
        day.count === 1 ? "entry" : "entries"
      }`;
    const selected = selectedDate === day.date;
    const classes = cn(
      cell.box,
      cell.radius,
      LEVEL_CLASS[level],
      selected && "ring-1 ring-primary ring-offset-1 ring-offset-background",
    );
    if (onSelectDay) {
      return (
        <button
          key={day.date}
          type="button"
          aria-label={title}
          aria-pressed={selected}
          title={title}
          onClick={() => onSelectDay(day.date)}
          className={cn(
            classes,
            // Calm recognition on hover/focus — a quiet ring, never a scale
            // bounce. Ties to "this day is hoverable", then settles.
            "transition-colors hover:ring-1 hover:ring-border-hover focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-primary",
          )}
        />
      );
    }
    return <span key={day.date} className={classes} title={title} />;
  };

  const legendRow = legend ? (
    <div className="flex items-center gap-1.5 text-[10px] text-foreground-tertiary">
      <span>Less</span>
      {LEVEL_CLASS.map((cls, i) => (
        <span key={i} className={cn(cell.box, cell.radius, cls)} />
      ))}
      <span>More</span>
    </div>
  ) : null;

  // ── Compact register — preserved byte-for-byte for existing consumers. ──
  if (!rich) {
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
          className={cn("grid grid-flow-col grid-rows-7", cell.gap)}
          role="img"
          aria-label={
            caption ?? `Work velocity over the last ${data.length} days`
          }
        >
          {cells.map((day, i) => renderCell(day, day ? day.date : `pad-${i}`))}
        </div>
        {legendRow}
      </div>
    );
  }

  // ── Calendar register — week columns with month + weekday axes. ──
  const first = data[0];
  const leadOffset = first ? weekdayOf(first.date) : 0;
  const padded: (VelocityDay | null)[] = [
    ...Array.from({ length: leadOffset }, () => null),
    ...data,
  ];
  while (padded.length % 7 !== 0) {
    padded.push(null);
  }
  const weeks: (VelocityDay | null)[][] = [];
  for (let i = 0; i < padded.length; i += 7) {
    weeks.push(padded.slice(i, i + 7));
  }

  // First column of each month gets a label; the rest stay blank.
  let lastMonth = -1;
  const monthLabels = weeks.map((week) => {
    const firstDay = week.find(Boolean) as VelocityDay | undefined;
    if (!firstDay) {
      return "";
    }
    const m = monthOf(firstDay.date);
    if (m !== lastMonth) {
      lastMonth = m;
      return MONTH[m] ?? "";
    }
    return "";
  });

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      {caption ? (
        <p className="text-[12px] leading-5 text-foreground-secondary">
          {caption}
        </p>
      ) : null}

      <div className="flex flex-col gap-1">
        {showMonths ? (
          <div
            className={cn("flex", cell.gap)}
            style={{ paddingLeft: showWeekdays ? 32 : 0 }}
          >
            {monthLabels.map((label, i) => (
              <div key={i} className={cn("relative", cell.box)} aria-hidden>
                {label ? (
                  <span className="absolute left-0 top-0 whitespace-nowrap text-[10px] leading-none text-foreground-tertiary">
                    {label}
                  </span>
                ) : null}
              </div>
            ))}
          </div>
        ) : null}

        <div className="flex gap-1">
          {showWeekdays ? (
            <div className={cn("flex flex-col", cell.gap)} aria-hidden>
              {WEEKDAY.map((label, row) => (
                <div
                  key={label}
                  className={cn(
                    cell.box,
                    "flex w-7 items-center text-[10px] leading-none text-foreground-tertiary",
                  )}
                >
                  {row % 2 === 1 ? label : ""}
                </div>
              ))}
            </div>
          ) : null}

          <div
            className={cn("flex", cell.gap)}
            role="img"
            aria-label={
              caption ?? `Work velocity over the last ${data.length} days`
            }
          >
            {weeks.map((week, wi) => (
              <div key={wi} className={cn("flex flex-col", cell.gap)}>
                {week.map((day, di) =>
                  renderCell(day, day ? day.date : `pad-${wi}-${di}`),
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {legendRow}
    </div>
  );
}
