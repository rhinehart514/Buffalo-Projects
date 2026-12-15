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
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
} from "react";

import styles from "./Chart.module.css";

import {
  HourglassGlyph,
  MoonGlyph,
  Pictogram,
  type PictogramName,
} from "@/icons/Pictograms";
import { cn } from "@/lib/utils";

/*
 * The charts every signed-in page draws with (12/14, the Instrument frame):
 * a day strip, a line against usual, week bars, a share area, a heat grid
 * and a since bullet, and the pictogram instruments (a glyph grid, a pace
 * arrow, a share ring, the sky arc, the hourglass and a project's seal).
 * Blue is what went live and the crosshair, `glyph` grey a counted day, amber
 * "needs a look"; an empty day is nothing. One crosshair runs through every
 * time chart inside a CrosshairProvider, and the chart under the pointer
 * shows a chip with the date and the exact value. Every chart has an
 * accessible name. Each draws in once when it mounts (Chart.module.css), and
 * only fades with reduced motion.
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
        // A tick at most 2px wide, centred on its day where the crosshair
        // falls: a wide strip stays a row of marks, never a slab.
        const tick = Math.max(1, Math.min(2, step - 1));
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
                  x={d * step + (step - tick) / 2}
                  y={height - h}
                  width={tick}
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
        // Six tenths of its week, 20px at most, centred where the crosshair
        // falls: a wide chart keeps air between its bars.
        const bar = Math.max(2, Math.min(slot - 2, slot * 0.6, 20));
        const left = (w: number) => w * slot + (slot - bar) / 2;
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
                    className={cn(styles["bar"], styles["baseline"])}
                    x={left(w)}
                    y={height - h(behind[w] ?? 0)}
                    width={bar}
                    height={h(behind[w] ?? 0)}
                  />
                ) : null}
                <rect
                  className={cn(
                    styles["grow"],
                    styles["bar"],
                    warn?.[w]
                      ? styles["warn"]
                      : tone === "base"
                        ? styles["baseline"]
                        : styles["measure"],
                  )}
                  style={order(w)}
                  x={left(w)}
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
        // Cells sit on a pitch that spans the drawing exactly, a small gap
        // between them: 3px once a cell is 12px or more, 2px from 7, else 1.
        const px = width / Math.max(1, cols);
        const py = height / Math.max(1, rows);
        const pitch = Math.min(px, py);
        const gap = pitch >= 12 ? 3 : pitch >= 7 ? 2 : 1;
        const cw = (width + gap) / Math.max(1, cols);
        const ch = (height + gap) / Math.max(1, rows);
        return cells.flatMap((row, r) =>
          row.map((n, c) => (
            <rect
              key={`${r}-${c}`}
              className={
                styles[`heat${n ? Math.min(4, Math.ceil((n / top) * 4)) : 0}`]
              }
              x={c * cw}
              y={r * ch}
              width={Math.max(1, cw - gap)}
              height={Math.max(1, ch - gap)}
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
              className={cn(styles["bar"], styles["track"])}
              x={0}
              y={mid - 2}
              width={w}
              height={4}
            />
            {days === null ? null : (
              <rect
                className={cn(
                  styles["bar"],
                  days >= after ? styles["warn"] : styles["measure"],
                )}
                x={0}
                y={mid - 2}
                width={Math.max(3, x(days))}
                height={4}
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

/* ---------- the pictogram instruments ---------- */

/** A CSS custom property for a mark's place in its chart's draw-in. */
function order(i: number): CSSProperties {
  return { "--i": i } as CSSProperties;
}

/**
 * A chart drawn at its own size rather than its cell's: the instruments.
 * The chip says `tip(index)` for the part under the pointer; `pick` names
 * that part, and the week it belongs to if it is a day (for the crosshair).
 */
function FixedFrame({
  label,
  width,
  height,
  title,
  tip,
  pick,
  fit = false,
  children,
}: {
  label: string;
  width: number;
  height: number;
  title?: string | undefined;
  tip: (index: number) => ChartTip | null;
  pick?: (x: number, y: number) => { index: number; day?: number } | null;
  /** Shrinks with its box, keeping its shape: a row of faces on a phone. */
  fit?: boolean;
  children: ReactNode;
}) {
  const { set } = useContext(CrosshairContext);
  const [hover, setHover] = useState<{ index: number; x: number } | null>(null);
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - box.left;
    const y = event.clientY - box.top;
    const hit = pick ? pick(x, y) : { index: 0 };
    setHover(hit ? { index: hit.index, x } : null);
    if (hit?.day !== undefined) {
      set(hit.day);
    }
  };
  const leave = () => {
    setHover(null);
    if (pick) {
      set(null);
    }
  };
  const said = hover ? tip(hover.index) : null;
  return (
    <div
      className={cn(styles["chart"], styles["fixed"])}
      data-fit={fit ? "" : undefined}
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
        {children}
      </svg>
      {hover && said ? (
        <div className={styles["chip"]} style={{ left: hover.x }}>
          {title ? <span className={styles["chipTitle"]}>{title}</span> : null}
          <span className={styles["chipWhen"]}>{said.when}</span>
          <span className={styles["chipValue"]}>{said.value}</span>
        </div>
      ) : null}
    </div>
  );
}

const PITCH = 13;
const GLYPH = 12;

/**
 * The last 28 days as four weeks of seven, a pictogram on each day it
 * happened (a hammer for a day worked, a rocket for a day it went live) and
 * nothing on a day it didn't, over one faint baseline. The crosshair's week
 * stays lit and the other weeks dim.
 */
export function GlyphGrid({
  label,
  days,
  glyph,
  title,
  tip,
}: Omit<ChartProps, "height"> & {
  /** Twenty-eight days, oldest first: truthy on a day it happened. */
  readonly days: readonly (number | boolean)[];
  readonly glyph: Extract<PictogramName, "hammer" | "rocket">;
  readonly tip: (day: number) => ChartTip | null;
}) {
  const { week } = useClock();
  const first = CHART_WEEKS - 4;
  const width = 7 * PITCH - 1;
  const height = 4 * PITCH + 2;
  let n = 0;
  return (
    <FixedFrame
      label={label}
      width={width}
      height={height}
      title={title}
      tip={tip}
      pick={(x, y) => {
        const col = Math.min(6, Math.max(0, Math.floor(x / PITCH)));
        const row = Math.min(3, Math.max(0, Math.floor(y / PITCH)));
        const index = row * 7 + col;
        return { index, day: (first + row) * 7 + col };
      }}
    >
      <line
        className={styles["faint"]}
        x1={0}
        x2={width}
        y1={height - 0.5}
        y2={height - 0.5}
      />
      {[0, 1, 2, 3].map((row) => (
        <g
          key={row}
          className={styles["gridWeek"]}
          data-dim={week !== null && week !== first + row ? "" : undefined}
        >
          {Array.from({ length: 7 }, (_, col) => {
            const at = row * 7 + col;
            if (!days[at]) {
              return null;
            }
            const i = n;
            n += 1;
            return (
              <g
                key={col}
                className={cn(
                  styles["pop"],
                  glyph === "rocket" ? styles["glyphLive"] : styles["glyph"],
                )}
                style={order(i)}
              >
                <Pictogram
                  name={glyph}
                  x={col * PITCH}
                  y={row * PITCH}
                  size={GLYPH}
                />
              </g>
            );
          })}
        </g>
      ))}
    </FixedFrame>
  );
}

/** A pace's tilt: 1× flat, 2× up 45°, ½× down 45°, held within ±60°. */
export function paceTilt(value: number): number {
  return -Math.max(-60, Math.min(60, Math.log2(value) * 45));
}

/**
 * Pace as an arrow: flat at usual, up when faster, down when slower; amber
 * below 0.9×. Nothing is drawn while it is too early to tell.
 */
export function PaceArrow({
  label,
  value,
  title,
  tip,
}: Omit<ChartProps, "height"> & {
  readonly value: number | null;
  readonly tip: ChartTip | null;
}) {
  const c = 14;
  return (
    <FixedFrame
      label={label}
      width={28}
      height={28}
      title={title}
      tip={() => tip}
    >
      {value === null ? null : (
        <g
          className={cn(
            styles["tilt"],
            value < 0.9 ? styles["strokeWarn"] : styles["strokeGlyph"],
          )}
          style={{ transform: `rotate(${paceTilt(value)}deg)` }}
        >
          <line x1={5} x2={22} y1={c} y2={c} />
          <polyline points={`17,${c - 5} 22.5,${c} 17,${c + 5}`} />
        </g>
      )}
    </FixedFrame>
  );
}

/**
 * A share from 0 to 1 as a ring, the agent sparkle at its centre. With no
 * share to say, only the track.
 */
export function ShareRing({
  label,
  value,
  size = 28,
  title,
  tip,
}: Omit<ChartProps, "height"> & {
  readonly value: number | null;
  readonly size?: number;
  readonly tip: ChartTip | null;
}) {
  const c = size / 2;
  const r = c - 2.5;
  return (
    <FixedFrame
      label={label}
      width={size}
      height={size}
      title={title}
      tip={() => tip}
    >
      <circle className={styles["ringTrack"]} cx={c} cy={c} r={r} />
      {value ? (
        <circle
          className={styles["ringArc"]}
          cx={c}
          cy={c}
          r={r}
          pathLength={100}
          strokeDasharray={100}
          strokeDashoffset={100 - value * 100}
          transform={`rotate(-90 ${c} ${c})`}
        />
      ) : null}
      <Pictogram
        name="spark"
        x={c - 4.5}
        y={c - 4.5}
        size={9}
        className={value ? styles["sparkOn"] : styles["sparkOff"]}
      />
    </FixedFrame>
  );
}

/**
 * The usual hour on the day's arc from 6am to 6pm: the sun by day, the moon
 * from 6pm. With no hour, only the horizon.
 */
export function SkyArc({
  label,
  hour,
  title,
  tip,
}: Omit<ChartProps, "height"> & {
  readonly hour: number | null;
  readonly tip: ChartTip | null;
}) {
  const width = 56;
  const height = 28;
  const base = height - 3;
  const cx = width / 2;
  const R = cx - 5;
  const night = hour !== null && (hour < 6 || hour >= 18);
  const f =
    hour === null
      ? 0
      : Math.min(
          0.96,
          Math.max(0.04, (night ? (hour + 6) % 24 : hour - 6) / 12),
        );
  const x = cx - R * Math.cos(Math.PI * f);
  const y = base - R * Math.sin(Math.PI * f);
  return (
    <FixedFrame
      label={label}
      width={width}
      height={height}
      title={title}
      tip={() => tip}
    >
      <line className={styles["faint"]} x1={0} x2={width} y1={base} y2={base} />
      {hour === null ? null : (
        <>
          <circle
            className={styles["sky"]}
            cx={cx}
            cy={base}
            r={R}
            pathLength={100}
            strokeDasharray="50 50"
            transform={`rotate(180 ${cx} ${base})`}
          />
          <g className={cn(styles["rise"], styles["fillGlyph"])}>
            {night ? (
              <MoonGlyph cx={x} cy={y} />
            ) : (
              <>
                <circle cx={x} cy={y} r={3.2} />
                {Array.from({ length: 8 }, (_, k) => {
                  const a = (k * Math.PI) / 4;
                  return (
                    <line
                      key={k}
                      className={styles["ray"]}
                      x1={x + 5 * Math.cos(a)}
                      y1={y + 5 * Math.sin(a)}
                      x2={x + 6.6 * Math.cos(a)}
                      y2={y + 6.6 * Math.sin(a)}
                    />
                  );
                })}
              </>
            )}
          </g>
        </>
      )}
    </FixedFrame>
  );
}

/**
 * Days since the last progress as an hourglass whose sand has run: all
 * fallen and amber at `after` days (14 by default). Unknown: an empty glass.
 */
export function Hourglass({
  label,
  days,
  after = 14,
  height = 24,
  fit = false,
  title,
  tip,
}: Omit<ChartProps, "height"> & {
  readonly days: number | null;
  readonly after?: number;
  readonly height?: number;
  /** Shrinks with its box: one of a row of faces. */
  readonly fit?: boolean;
  readonly tip: ChartTip | null;
}) {
  const width = Math.round((height * 20) / 24);
  return (
    <FixedFrame
      label={label}
      width={width}
      height={height}
      title={title}
      tip={() => tip}
      fit={fit}
    >
      <HourglassGlyph
        fallen={days === null ? 0 : days / after}
        height={height}
        className={cn(
          days === null
            ? styles["inkOff"]
            : days >= after
              ? styles["inkWarn"]
              : styles["inkGlyph"],
        )}
        sandClassName={days === null ? styles["sandNone"] : styles["sand"]}
      />
    </FixedFrame>
  );
}

/**
 * A project's face: one tick a day for twelve weeks, clockwise from the top,
 * long on a busy day and blue on a day it went live. A quiet project's seal
 * is smaller, its idle days left out and its ticks muted, so it never reads
 * as an empty avatar; a muted ring holds it, so a project with one day of
 * work never reads as a stray mark. It turns once when its row is hovered.
 */
export function Seal({
  label,
  daily,
  live,
  size = 36,
  quiet = false,
  faded = false,
  scores,
  warnBelow = 40,
}: {
  readonly label: string;
  /**
   * A score out of 100 at the end of each week, oldest first; the ring
   * around the ticks draws the clock's week, or this week. Null: not scored
   * that week, the track alone. Absent: no ring.
   */
  readonly scores?: readonly (number | null)[];
  /** The ring turns amber under this score. */
  readonly warnBelow?: number;
  /** Pieces of evidence each day, oldest first, 84 days. */
  readonly daily: readonly number[];
  /** Truthy on a day something went live, oldest first. */
  readonly live: readonly (number | boolean)[];
  readonly size?: number;
  readonly quiet?: boolean;
  /** Dimmed: in a lead row, a project that didn't move that week. */
  readonly faded?: boolean;
}) {
  const { week } = useClock();
  const c = size / 2;
  const ringed = scores !== undefined;
  const ring = c - 1.25;
  const score = ringed ? (scores[week ?? scores.length - 1] ?? null) : null;
  const scale = quiet ? 0.72 : 1;
  const outer = ringed ? c - 4 : c - 0.5;
  const r0 = outer * 0.54 * scale;
  const r1 = outer * scale;
  const top = Math.log1p(Math.max(1, ...daily));
  const width = size >= 36 ? 1 : 0.85;
  const ticks: ReactNode[] = [];
  daily.forEach((v, i) => {
    const on = v > 0;
    // An empty day is nothing (DESIGN, charts): no stub, so a seal with a
    // few days worked never reads as a spinner.
    if (!on) {
      return;
    }
    const a = ((i + 0.5) / daily.length) * Math.PI * 2;
    const len = (r1 - r0) * (0.3 + (0.7 * Math.log1p(v)) / top);
    const went = Boolean(live[i]);
    ticks.push(
      <line
        key={i}
        className={
          quiet
            ? styles["tickQuiet"]
            : went
              ? styles["tickLive"]
              : styles["tickOn"]
        }
        strokeWidth={went ? width + 0.25 : width}
        x1={c + r0 * Math.sin(a)}
        y1={c - r0 * Math.cos(a)}
        x2={c + (r0 + len) * Math.sin(a)}
        y2={c - (r0 + len) * Math.cos(a)}
      />,
    );
  });
  return (
    <svg
      className={styles["seal"]}
      data-faded={faded ? "" : undefined}
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={label}
    >
      {ringed ? (
        <circle className={styles["sealTrack"]} cx={c} cy={c} r={ring} />
      ) : quiet ? (
        <circle className={styles["sealTrack"]} cx={c} cy={c} r={r1} />
      ) : null}
      {score ? (
        <circle
          className={
            score < warnBelow ? styles["sealScoreWarn"] : styles["sealScore"]
          }
          cx={c}
          cy={c}
          r={ring}
          pathLength={100}
          strokeDasharray={100}
          strokeDashoffset={100 - score}
          transform={`rotate(-90 ${c} ${c})`}
        />
      ) : null}
      <g className={styles["spin"]}>{ticks}</g>
      {quiet ? (
        <circle className={styles["sealDot"]} cx={c} cy={c} r={1.5} />
      ) : null}
    </svg>
  );
}
