"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent,
  type ReactNode,
} from "react";

import styles from "./Chart.module.css";

import { cn } from "@/lib/utils";

/*
 * The six charts every signed-in page draws with (12/14, the Instrument
 * frame): a day strip, a line against usual, week bars, a share area, a heat
 * grid and a since bullet. Blue is the measure, grey the baseline, amber
 * "needs a look". One crosshair runs through every time chart inside a
 * CrosshairProvider, and the chart under the pointer shows a chip with the
 * date and the exact value. Every chart has an accessible name.
 */

/** Twelve weeks, the window every time chart shares. */
export const CHART_DAYS = 84;
export const CHART_WEEKS = 12;

/** What the chip says where the pointer is: the date, then the exact value. */
export interface ChartTip {
  readonly when: string;
  readonly value: string;
}

interface Crosshair {
  /** The day every time chart marks: under the pointer, else the one stepped to. */
  readonly day: number | null;
  /** The pointer's day (null when it leaves a chart). */
  readonly set: (day: number | null) => void;
  /** The day stepped to by keyboard, kept until Escape. */
  readonly pinned: number | null;
  readonly pin: (day: number | null) => void;
}

const CrosshairContext = createContext<Crosshair>({
  day: null,
  set: () => undefined,
  pinned: null,
  pin: () => undefined,
});

/**
 * One clock for every time chart inside it (12/14): the day under the
 * pointer, or the week stepped to with the arrow keys (`useClockKeys`).
 * Every chart draws its crosshair there and a lead row restates its figures
 * for that week (`useClock`).
 */
export function CrosshairProvider({ children }: { children: ReactNode }) {
  const [hover, setHover] = useState<number | null>(null);
  const [pinned, setPinned] = useState<number | null>(null);
  const set = useCallback((next: number | null) => setHover(next), []);
  const pin = useCallback((next: number | null) => setPinned(next), []);
  const value = useMemo(
    () => ({ day: hover ?? pinned, set, pinned, pin }),
    [hover, pinned, set, pin],
  );
  return (
    <CrosshairContext.Provider value={value}>
      {children}
    </CrosshairContext.Provider>
  );
}

/** The clock's week (0 oldest, 11 this week), or null at now. */
export function useClock(): {
  readonly week: number | null;
  readonly pinned: number | null;
  readonly pin: (week: number | null) => void;
} {
  const { day, pinned, pin } = useContext(CrosshairContext);
  return {
    week: day === null ? null : Math.floor(day / 7),
    pinned: pinned === null ? null : Math.floor(pinned / 7),
    pin: useCallback(
      (week: number | null) => pin(week === null ? null : week * 7 + 3),
      [pin],
    ),
  };
}

/** Whether a key press lands in something a person is typing into. */
export function isTyping(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) ||
      Boolean(target.closest("[role=dialog], [role=listbox]")))
  );
}

/**
 * The arrow keys step the clock a week at a time, from this week back;
 * Escape returns it to now. Off while typing or inside a dialog.
 */
export function useClockKeys(enabled = true): void {
  const { pinned, pin } = useClock();
  useEffect(() => {
    if (!enabled) {
      return undefined;
    }
    const onKey = (event: KeyboardEvent) => {
      if (
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        isTyping(event.target)
      ) {
        return;
      }
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        const from = pinned ?? CHART_WEEKS;
        const next = Math.min(
          CHART_WEEKS - 1,
          Math.max(0, from + (event.key === "ArrowLeft" ? -1 : 1)),
        );
        pin(
          event.key === "ArrowRight" && pinned === CHART_WEEKS - 1
            ? null
            : next,
        );
      } else if (event.key === "Escape" && pinned !== null) {
        event.preventDefault();
        event.stopImmediatePropagation();
        pin(null);
      }
    };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, [enabled, pinned, pin]);
}

/** The element's width, read before paint and kept as it resizes. */
function useWidth(fallback: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(fallback);
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) {
      return undefined;
    }
    setWidth(node.clientWidth || fallback);
    const observer = new ResizeObserver(([entry]) => {
      if (entry) {
        setWidth(Math.max(1, Math.round(entry.contentRect.width)));
      }
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [fallback]);
  return { ref, width };
}

type Unit = "day" | "week" | "grid" | "none";

function xOf(unit: "day" | "week", index: number, width: number): number {
  return unit === "week"
    ? ((index + 0.5) * width) / CHART_WEEKS
    : ((index + 0.5) * width) / CHART_DAYS;
}

/** Every chart's own props: its name, its height and its chip. */
export interface ChartProps {
  /** The accessible name: what the chart shows, with its headline value. */
  readonly label: string;
  readonly height?: number;
  /** The chip's first line when several charts share a page: the record. */
  readonly title?: string | undefined;
}

function Frame({
  label,
  unit,
  height,
  title,
  tip,
  pick,
  children,
}: {
  label: string;
  unit: Unit;
  height: number;
  title?: string | undefined;
  tip: (index: number) => ChartTip | null;
  /** For the grid: which cell is under the pointer. */
  pick?: (x: number, y: number, width: number) => number | null;
  children: (width: number) => ReactNode;
}) {
  const { ref, width } = useWidth(120);
  const { day, set } = useContext(CrosshairContext);
  const [hover, setHover] = useState<{ index: number; x: number } | null>(null);

  const move = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const x = Math.min(Math.max(0, event.clientX - box.left), box.width - 1);
    const y = event.clientY - box.top;
    if (unit === "grid" || unit === "none") {
      const cell = unit === "none" ? 0 : (pick?.(x, y, box.width) ?? null);
      setHover(cell === null ? null : { index: cell, x });
      return;
    }
    const at = Math.floor((x / box.width) * CHART_DAYS);
    const index = unit === "week" ? Math.floor(at / 7) : at;
    set(unit === "week" ? index * 7 + 3 : at);
    setHover({ index, x: xOf(unit, index, box.width) });
  };
  const leave = () => {
    setHover(null);
    if (unit === "day" || unit === "week") {
      set(null);
    }
  };

  const shared =
    (unit !== "day" && unit !== "week") || day === null
      ? null
      : xOf(unit, unit === "week" ? Math.floor(day / 7) : day, width);
  const said = hover ? tip(hover.index) : null;

  return (
    <div
      ref={ref}
      className={styles["chart"]}
      role="img"
      aria-label={label}
      onPointerMove={move}
      onPointerLeave={leave}
    >
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        aria-hidden="true"
        className={styles["svg"]}
      >
        {children(width)}
        {shared === null ? null : (
          <line
            className={styles["cross"]}
            x1={shared}
            x2={shared}
            y1={-4}
            y2={height + 4}
          />
        )}
      </svg>
      {hover && said ? (
        <div
          className={styles["chip"]}
          style={{ left: hover.x }}
          data-flip={hover.x > width / 2 ? "" : undefined}
        >
          {title ? <span className={styles["chipTitle"]}>{title}</span> : null}
          <span className={styles["chipWhen"]}>{said.when}</span>
          <span className={styles["chipValue"]}>{said.value}</span>
        </div>
      ) : null}
    </div>
  );
}

/* ---------- 1. day strip ---------- */

/**
 * A tick for every day of the twelve weeks: on days the measure happened.
 * `scaled` makes a tick as tall as the day's count, else every tick is full.
 */
export function DayStrip({
  label,
  values,
  height = 28,
  title,
  scaled = false,
  tip,
}: ChartProps & {
  readonly values: readonly number[];
  readonly scaled?: boolean;
  readonly tip: (day: number) => ChartTip | null;
}) {
  const top = Math.max(1, ...values);
  return (
    <Frame label={label} unit="day" height={height} title={title} tip={tip}>
      {(w) => {
        const step = w / CHART_DAYS;
        return (
          <>
            <line
              className={styles["base"]}
              x1={0}
              x2={w}
              y1={height - 0.5}
              y2={height - 0.5}
            />
            {values.map((n, d) => {
              if (!n) {
                return null;
              }
              const h = scaled ? (0.3 + (0.7 * n) / top) * height : height;
              return (
                <rect
                  key={d}
                  className={styles["measure"]}
                  x={d * step}
                  y={height - h}
                  width={Math.max(1, step - 1)}
                  height={h}
                />
              );
            })}
          </>
        );
      }}
    </Frame>
  );
}

/* ---------- 2. line against usual ---------- */

/**
 * A line against its usual (a dashed level, 1× by default): blue where it
 * runs at or above usual, amber below. Points are days or weeks.
 */
export function LineChart({
  label,
  values,
  usual = 1,
  unit = "day",
  height = 28,
  title,
  tip,
}: ChartProps & {
  readonly values: readonly (number | null)[];
  readonly usual?: number;
  readonly unit?: "day" | "week";
  readonly tip: (index: number) => ChartTip | null;
}) {
  const top = Math.max(usual * 2, ...values.map((v) => v ?? 0));
  const last = [...values].reverse().findIndex((v) => v !== null);
  const end = last === -1 ? null : values.length - 1 - last;
  return (
    <Frame label={label} unit={unit} height={height} title={title} tip={tip}>
      {(w) => {
        const y = (v: number) => height - 2 - (v / top) * (height - 4);
        const segments: ReactNode[] = [];
        for (let i = 1; i < values.length; i += 1) {
          const a = values[i - 1];
          const b = values[i];
          if (a == null || b == null) {
            continue;
          }
          segments.push(
            <line
              key={i}
              className={b >= usual ? styles["lineUp"] : styles["lineDown"]}
              x1={xOf(unit, i - 1, w)}
              x2={xOf(unit, i, w)}
              y1={y(a)}
              y2={y(b)}
            />,
          );
        }
        const now = end === null ? null : (values[end] ?? null);
        return (
          <>
            <line
              className={styles["usual"]}
              x1={0}
              x2={w}
              y1={y(usual)}
              y2={y(usual)}
            />
            {segments}
            {end === null || now === null ? null : (
              <circle
                className={now >= usual ? styles["dotUp"] : styles["dotDown"]}
                cx={xOf(unit, end, w)}
                cy={y(now)}
                r={2.5}
              />
            )}
          </>
        );
      }}
    </Frame>
  );
}

/* ---------- 3. week bars ---------- */

/**
 * A bar a week. `behind` draws a grey total behind the blue measure (days
 * with progress behind the days something went live); `tone="base"` draws
 * the bars themselves grey; `warn` marks the weeks that need a look.
 */
export function WeekBars({
  label,
  values,
  behind,
  max,
  tone = "measure",
  warn,
  height = 28,
  title,
  tip,
}: ChartProps & {
  readonly values: readonly number[];
  readonly behind?: readonly number[] | undefined;
  readonly max?: number | undefined;
  readonly tone?: "measure" | "base";
  readonly warn?: readonly boolean[] | undefined;
  readonly tip: (week: number) => ChartTip | null;
}) {
  const top = Math.max(1, max ?? 0, ...values, ...(behind ?? []));
  return (
    <Frame label={label} unit="week" height={height} title={title} tip={tip}>
      {(width) => {
        const slot = width / CHART_WEEKS;
        const bar = Math.max(2, slot - 3);
        const h = (n: number) => (Math.min(n, top) / top) * height;
        return (
          <>
            <line
              className={styles["base"]}
              x1={0}
              x2={width}
              y1={height - 0.5}
              y2={height - 0.5}
            />
            {values.map((n, w) => (
              <g key={w}>
                {behind ? (
                  <rect
                    className={styles["baseline"]}
                    x={w * slot}
                    y={height - h(behind[w] ?? 0)}
                    width={bar}
                    height={h(behind[w] ?? 0)}
                  />
                ) : null}
                <rect
                  className={cn(
                    warn?.[w]
                      ? styles["warn"]
                      : tone === "base"
                        ? styles["baseline"]
                        : styles["measure"],
                  )}
                  x={w * slot}
                  y={height - h(n)}
                  width={bar}
                  height={h(n)}
                />
              </g>
            ))}
          </>
        );
      }}
    </Frame>
  );
}

/* ---------- 4. share area ---------- */

/** A share from 0 to 1, week by week, as a filled area; gaps where unknown. */
export function ShareArea({
  label,
  values,
  height = 28,
  title,
  tip,
}: ChartProps & {
  readonly values: readonly (number | null)[];
  readonly tip: (week: number) => ChartTip | null;
}) {
  return (
    <Frame label={label} unit="week" height={height} title={title} tip={tip}>
      {(w) => {
        const y = (v: number) => height - 1 - v * (height - 3);
        // Runs of known weeks, each drawn as its own area.
        const runs: { i: number; v: number }[][] = [];
        values.forEach((v, i) => {
          if (v === null) {
            return;
          }
          const run = runs.at(-1);
          if (run && run.at(-1)!.i === i - 1) {
            run.push({ i, v });
          } else {
            runs.push([{ i, v }]);
          }
        });
        const last = runs.at(-1)?.at(-1);
        return (
          <>
            <line
              className={styles["base"]}
              x1={0}
              x2={w}
              y1={height - 0.5}
              y2={height - 0.5}
            />
            {runs.map((run) => {
              const points = run.map(
                (p) => `${xOf("week", p.i, w).toFixed(1)},${y(p.v).toFixed(1)}`,
              );
              const first = xOf("week", run[0]!.i, w).toFixed(1);
              const end = xOf("week", run.at(-1)!.i, w).toFixed(1);
              return (
                <g key={run[0]!.i}>
                  <polygon
                    className={styles["area"]}
                    points={`${first},${height} ${points.join(" ")} ${end},${height}`}
                  />
                  <polyline
                    className={styles["areaLine"]}
                    points={points.join(" ")}
                  />
                </g>
              );
            })}
            {last ? (
              <circle
                className={styles["dotUp"]}
                cx={xOf("week", last.i, w)}
                cy={y(last.v)}
                r={2.5}
              />
            ) : null}
          </>
        );
      }}
    </Frame>
  );
}

/* ---------- 5. heat grid ---------- */

/**
 * Rows by columns, darker where more happened: weekday by hour for when the
 * work lands. `tip` answers for a cell as row and column.
 */
export function HeatGrid({
  label,
  cells,
  height = 28,
  title,
  tip,
}: ChartProps & {
  readonly cells: readonly (readonly number[])[];
  readonly tip: (row: number, col: number) => ChartTip | null;
}) {
  const rows = cells.length;
  const cols = cells[0]?.length ?? 0;
  const top = Math.max(1, ...cells.flat());
  return (
    <Frame
      label={label}
      unit="grid"
      height={height}
      title={title}
      pick={(x, y, width) => {
        const row = Math.floor((y / height) * rows);
        const col = Math.floor((x / width) * cols);
        return row >= 0 && row < rows && col >= 0 && col < cols
          ? row * cols + col
          : null;
      }}
      tip={(cell) => tip(Math.floor(cell / cols), cell % cols)}
    >
      {(width) => {
        const cw = width / Math.max(1, cols);
        const ch = height / Math.max(1, rows);
        return cells.flatMap((row, r) =>
          row.map((n, c) => (
            <rect
              key={`${r}-${c}`}
              className={
                styles[`heat${n ? Math.min(4, Math.ceil((n / top) * 4)) : 0}`]
              }
              x={c * cw}
              y={r * ch}
              width={Math.max(1, cw - 1)}
              height={Math.max(1, ch - 1)}
            />
          )),
        );
      }}
    </Frame>
  );
}

/* ---------- 6. since bullet ---------- */

/**
 * How long since something, on a track with a tick at the point it needs a
 * look (`after`, 14 days by default): blue before it, amber past it.
 */
export function SinceBullet({
  label,
  days,
  after = 14,
  max = 120,
  height = 28,
  title,
  tip,
}: ChartProps & {
  readonly days: number | null;
  readonly after?: number;
  readonly max?: number;
  readonly tip: ChartTip | null;
}) {
  return (
    <Frame
      label={label}
      unit="none"
      height={height}
      title={title}
      tip={() => tip}
    >
      {(w) => {
        const mid = height - 6;
        const x = (d: number) => Math.min(1, d / max) * w;
        return (
          <>
            <rect
              className={styles["track"]}
              x={0}
              y={mid - 2}
              width={w}
              height={4}
              rx={2}
            />
            {days === null ? null : (
              <rect
                className={days >= after ? styles["warn"] : styles["measure"]}
                x={0}
                y={mid - 2}
                width={Math.max(3, x(days))}
                height={4}
                rx={2}
              />
            )}
            <line
              className={styles["tick"]}
              x1={x(after)}
              x2={x(after)}
              y1={mid - 6}
              y2={mid + 6}
            />
          </>
        );
      }}
    </Frame>
  );
}
