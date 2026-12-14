"use client";

import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent,
  type ReactNode,
} from "react";

import styles from "./measures.module.css";
import {
  dateWord,
  dayWord,
  FORMULAS,
  hourWord,
  paceWord,
  percent,
  times,
  typicalMinutes,
  WEEKDAYS,
  weekWord,
  type MeasureKey,
} from "./words";

import { cn } from "@/lib/utils";
import type { AgentHelp } from "@/projectRecord/agentHelp";
import { QUIET_DAYS } from "@/projectRecord/measures";
import type { ProjectReadings } from "@/projectRecord/readings";

/*
 * Our own measures as small charts: one crosshair runs through every chart on
 * the page, and the chart under the pointer says what it shows there in plain
 * words. Every mark is read from a connected source; nothing here is typed.
 */

const DAYS = 84;
const WEEKS = 12;

interface Crosshair {
  readonly day: number | null;
  readonly set: (day: number | null) => void;
}

const CrosshairContext = createContext<Crosshair>({
  day: null,
  set: () => undefined,
});

/** One crosshair for every chart inside it: the day under the pointer. */
export function CrosshairProvider({ children }: { children: ReactNode }) {
  const [day, setDay] = useState<number | null>(null);
  const set = useCallback((next: number | null) => setDay(next), []);
  const value = useMemo(() => ({ day, set }), [day, set]);
  return (
    <CrosshairContext.Provider value={value}>
      {children}
    </CrosshairContext.Provider>
  );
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

type Unit = "day" | "week" | "grid";

function xOf(unit: Unit, index: number, width: number): number {
  return unit === "week"
    ? ((index + 0.5) * width) / WEEKS
    : ((index + 0.5) * width) / DAYS;
}

/**
 * A chart's frame: its accessible name, the shared crosshair, and the plain
 * words for wherever the pointer is. `say` answers for a day (`day` charts),
 * a week (`week` charts) or a cell (the weekday-by-hour grid).
 */
function ChartFrame({
  label,
  unit,
  height,
  title,
  say,
  pick,
  children,
}: {
  label: string;
  unit: Unit;
  height: number;
  /** The tooltip's first line: the project, or the page's own name. */
  title?: string | undefined;
  say: (index: number) => string;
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
    if (unit === "grid") {
      const cell = pick?.(x, y, box.width) ?? null;
      setHover(cell === null ? null : { index: cell, x });
      return;
    }
    const at = Math.floor((x / box.width) * DAYS);
    const index = unit === "week" ? Math.floor(at / 7) : at;
    set(unit === "week" ? index * 7 + 3 : at);
    setHover({ index, x: xOf(unit, index, box.width) });
  };
  const leave = () => {
    setHover(null);
    if (unit !== "grid") {
      set(null);
    }
  };

  const shared =
    unit === "grid" || day === null
      ? null
      : xOf(unit, unit === "week" ? Math.floor(day / 7) : day, width);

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
            y1={0}
            y2={height}
          />
        )}
      </svg>
      {hover ? (
        <div
          className={styles["tip"]}
          style={{ left: hover.x }}
          data-flip={hover.x > width / 2 ? "" : undefined}
        >
          {title ? <b>{title}</b> : null}
          <span>{say(hover.index)}</span>
        </div>
      ) : null}
    </div>
  );
}

/* ---------- one project's charts ---------- */

interface ChartProps {
  readonly r: ProjectReadings;
  readonly height: number;
  readonly title?: string | undefined;
}

/** A tick for every day of the twelve weeks with progress read that day. */
export function DaysChart({ r, height, title }: ChartProps) {
  const { days, daysWorked } = r.measures;
  return (
    <ChartFrame
      label={`Days worked: ${daysWorked} of the last 28 days had progress.`}
      unit="day"
      height={height}
      title={title}
      say={(d) =>
        `${dayWord(r.from, d)}: ${days[d] ? "progress read" : "nothing read"}`
      }
    >
      {(w) => {
        const step = w / DAYS;
        return (
          <>
            <line
              className={styles["base"]}
              x1={0}
              x2={w}
              y1={height - 0.5}
              y2={height - 0.5}
            />
            {days.map((on, d) =>
              on ? (
                <rect
                  key={d}
                  className={styles["ink"]}
                  x={d * step}
                  y={0}
                  width={Math.max(1, step - 1)}
                  height={height}
                />
              ) : null,
            )}
          </>
        );
      }}
    </ChartFrame>
  );
}

/** This week's days worked against the usual: blue above 1.0×, orange below. */
export function PaceChart({ r, height, title }: ChartProps) {
  const { pace } = r.measures;
  const top = Math.max(2, ...pace.map((p) => p ?? 0));
  const now = pace.at(-1) ?? null;
  return (
    <ChartFrame
      label={`Pace: ${now === null ? "too early to tell" : `${now.toFixed(2)}×, ${paceWord(now)}`}.`}
      unit="day"
      height={height}
      title={title}
      say={(d) => {
        const p = pace[d] ?? null;
        return `${dayWord(r.from, d)}: ${p === null ? "too early to tell" : `${p.toFixed(1)}× the usual pace`}`;
      }}
    >
      {(w) => {
        const y = (v: number) => height - 2 - (v / top) * (height - 4);
        const segments: ReactNode[] = [];
        for (let d = 1; d < DAYS; d += 1) {
          const a = pace[d - 1];
          const b = pace[d];
          if (a == null || b == null) {
            continue;
          }
          segments.push(
            <line
              key={d}
              className={b >= 1 ? styles["fast"] : styles["slow"]}
              x1={xOf("day", d - 1, w)}
              x2={xOf("day", d, w)}
              y1={y(a)}
              y2={y(b)}
            />,
          );
        }
        return (
          <>
            <line
              className={styles["usual"]}
              x1={0}
              x2={w}
              y1={y(1)}
              y2={y(1)}
            />
            {segments}
            {now === null ? null : (
              <circle
                className={now >= 1 ? styles["fastDot"] : styles["slowDot"]}
                cx={xOf("day", DAYS - 1, w)}
                cy={y(now)}
                r={2.5}
              />
            )}
          </>
        );
      }}
    </ChartFrame>
  );
}

/** A stem for each quiet stretch, as tall as it was long. */
export function QuietChart({ r, height, title }: ChartProps) {
  const { quiet, longestQuiet } = r.measures;
  const scale = Math.max(21, longestQuiet ?? 0);
  return (
    <ChartFrame
      label={
        longestQuiet === null
          ? "Quiet stretches: nothing read yet."
          : `Quiet stretches: ${quiet.length}, the longest ${longestQuiet} days.`
      }
      unit="day"
      height={height}
      title={title}
      say={(d) => {
        const stretch = quiet.find((q) => d >= q.start && d < q.start + q.days);
        if (!stretch) {
          return r.measures.days[d]
            ? `${dayWord(r.from, d)}: progress read`
            : `${dayWord(r.from, d)}: before anything was read`;
        }
        return `Quiet ${times(stretch.days, "day")} from ${dateWord(r.from, stretch.start)}${stretch.open ? ", still quiet" : ""}`;
      }}
    >
      {(w) => (
        <>
          <line
            className={styles["base"]}
            x1={0}
            x2={w}
            y1={height - 0.5}
            y2={height - 0.5}
          />
          {quiet.map((q) => {
            const x = ((q.start + q.days / 2) / DAYS) * w;
            const top = height - 3 - Math.min(1, q.days / scale) * (height - 6);
            const long = q.days >= QUIET_DAYS;
            return (
              <g
                key={q.start}
                className={cn(
                  styles["stem"],
                  long && styles["long"],
                  q.open && styles["open"],
                )}
              >
                <line x1={x} x2={x} y1={height} y2={top} />
                <circle cx={x} cy={top} r={2.5} />
              </g>
            );
          })}
        </>
      )}
    </ChartFrame>
  );
}

/** Each week: days with progress, and the days something went live or sold. */
export function HappenedChart({ r, height, title }: ChartProps) {
  const { happened, wentLive } = r.measures;
  const live = happened.reduce((total, w) => total + w.live, 0);
  return (
    <ChartFrame
      label={`What happened: ${times(live, "day")} something went live${wentLive === null ? "" : `, ${percent(wentLive)} of work days`}.`}
      unit="week"
      height={height}
      title={title}
      say={(w) => {
        const week = happened[w];
        if (!week) {
          return "";
        }
        const parts = [`${times(week.made, "day")} made progress`];
        if (week.live) {
          parts.push(`${week.live} went live`);
        }
        if (week.sold) {
          parts.push(`${week.sold} sold`);
        }
        return `${weekWord(r.from, w)}: ${parts.join(" · ")}`;
      }}
    >
      {(width) => {
        const slot = width / WEEKS;
        const bar = Math.max(2, slot - 3);
        const h = (n: number) => (Math.min(7, n) / 7) * height;
        return happened.map((week, w) => (
          <g key={w}>
            <rect
              className={styles["track"]}
              x={w * slot}
              y={0}
              width={bar}
              height={height}
            />
            <rect
              className={styles["soft"]}
              x={w * slot}
              y={height - h(week.made)}
              width={bar}
              height={h(week.made)}
            />
            <rect
              className={styles["live"]}
              x={w * slot}
              y={height - h(week.live)}
              width={bar}
              height={h(week.live)}
            />
            {week.sold ? (
              <rect
                className={styles["ink"]}
                x={w * slot}
                y={height - h(week.live) - h(week.sold)}
                width={bar}
                height={h(week.sold)}
              />
            ) : null}
          </g>
        ));
      }}
    </ChartFrame>
  );
}

/** Sittings each week. */
export function SessionsChart({ r, height, title }: ChartProps) {
  const { sessions, sessionMinutes } = r.measures;
  const top = Math.max(1, ...sessions);
  const total = sessions.reduce((a, b) => a + b, 0);
  return (
    <ChartFrame
      label={`Work sessions: ${total} in twelve weeks.`}
      unit="week"
      height={height}
      title={title}
      say={(w) => {
        const minutes = sessionMinutes[w];
        return `${weekWord(r.from, w)}: ${times(sessions[w] ?? 0, "session")}${minutes ? `, about ${minutes} min each` : ""}`;
      }}
    >
      {(width) => {
        const slot = width / WEEKS;
        const bar = Math.max(2, slot - 3);
        return (
          <>
            <line
              className={styles["base"]}
              x1={0}
              x2={width}
              y1={height - 0.5}
              y2={height - 0.5}
            />
            {sessions.map((n, w) => (
              <rect
                key={w}
                className={styles["soft"]}
                x={w * slot}
                y={height - (n / top) * height}
                width={bar}
                height={(n / top) * height}
              />
            ))}
          </>
        );
      }}
    </ChartFrame>
  );
}

/** Weekday by hour, Buffalo time: where the progress lands in a week. */
export function WhenChart({ r, height, title }: ChartProps) {
  const { when } = r.measures;
  const top = Math.max(1, ...when.flat());
  return (
    <ChartFrame
      label={`When you work: busiest at ${r.measures.busiestHour === null ? "no hour yet" : hourWord(r.measures.busiestHour)}, ${percent(r.measures.lateShare)} late at night.`}
      unit="grid"
      height={height}
      title={title}
      pick={(x, y, width) => {
        const row = Math.floor((y / height) * 7);
        const col = Math.floor((x / width) * 24);
        return row >= 0 && row < 7 && col >= 0 && col < 24
          ? row * 24 + col
          : null;
      }}
      say={(cell) => {
        const row = Math.floor(cell / 24);
        const hour = cell % 24;
        const n = when[row]?.[hour] ?? 0;
        return `${WEEKDAYS[row]}, ${hourWord(hour)}: ${n ? times(n, "time") : "nothing"}`;
      }}
    >
      {(width) => {
        const cw = width / 24;
        const ch = height / 7;
        return when.flatMap((row, d) =>
          row.map((n, hour) => (
            <rect
              key={`${d}-${hour}`}
              className={
                styles[`heat${n ? Math.min(4, Math.ceil((n / top) * 4)) : 0}`]
              }
              x={hour * cw}
              y={d * ch}
              width={Math.max(1, cw - 1)}
              height={Math.max(1, ch - 1)}
            />
          )),
        );
      }}
    </ChartFrame>
  );
}

/** Each week's commits an agent co-wrote, as a share; empty weeks stay flat. */
export function AgentHelpChart({
  help,
  from,
  height,
  title,
}: {
  help: Pick<AgentHelp, "commits" | "agentCommits" | "overall">;
  from: string;
  height: number;
  title?: string | undefined;
}) {
  return (
    <ChartFrame
      label={
        help.overall === null
          ? "Agent help: no commits read in twelve weeks."
          : `Agent help: an agent co-wrote ${percent(help.overall)} of commits in twelve weeks.`
      }
      unit="week"
      height={height}
      title={title}
      say={(w) => {
        const commits = help.commits[w] ?? 0;
        return commits
          ? `${weekWord(from, w)}: ${help.agentCommits[w] ?? 0} of ${times(commits, "commit")} with an agent`
          : `${weekWord(from, w)}: no commits`;
      }}
    >
      {(width) => {
        const slot = width / WEEKS;
        const bar = Math.max(2, slot - 3);
        return (
          <>
            <line
              className={styles["base"]}
              x1={0}
              x2={width}
              y1={height - 0.5}
              y2={height - 0.5}
            />
            {help.commits.map((commits, w) => {
              const share = commits ? (help.agentCommits[w] ?? 0) / commits : 0;
              return (
                <rect
                  key={w}
                  className={styles["soft"]}
                  x={w * slot}
                  y={height - share * height}
                  width={bar}
                  height={share * height}
                />
              );
            })}
          </>
        );
      }}
    </ChartFrame>
  );
}

/* ---------- a measure's value and words ---------- */

export interface MeasureView {
  readonly key: MeasureKey;
  readonly value: string;
  readonly sub: string;
  /** Orange when slower than usual or quiet too long. */
  readonly tone?: "warn" | undefined;
  readonly chart: (height: number, title?: string) => ReactNode;
}

/** Every measure of one project, in the table's order. */
export function measureViews(r: ProjectReadings): readonly MeasureView[] {
  const m = r.measures;
  const pace = m.pace.at(-1) ?? null;
  const live = m.happened.reduce((total, w) => total + w.live, 0);
  const sessions = m.sessions.reduce((a, b) => a + b, 0);
  const typical = typicalMinutes(m.sessionMinutes);
  return [
    {
      key: "days",
      value: `${m.daysWorked} of 28`,
      sub: "days with progress",
      chart: (h, t) => <DaysChart r={r} height={h} title={t} />,
    },
    {
      key: "pace",
      value: pace === null ? "–" : `${pace.toFixed(2)}×`,
      sub: paceWord(pace),
      tone: pace !== null && pace < 0.9 ? "warn" : undefined,
      chart: (h, t) => <PaceChart r={r} height={h} title={t} />,
    },
    {
      key: "quiet",
      value: m.longestQuiet === null ? "–" : `${m.longestQuiet}d`,
      sub: m.longestQuiet === null ? "nothing yet" : "longest quiet",
      tone:
        r.sinceEvidence !== null && r.sinceEvidence >= QUIET_DAYS
          ? "warn"
          : undefined,
      chart: (h, t) => <QuietChart r={r} height={h} title={t} />,
    },
    {
      key: "happened",
      value: `${live} went live`,
      sub:
        m.wentLive === null
          ? "made progress only"
          : `${percent(m.wentLive)} of work days`,
      chart: (h, t) => <HappenedChart r={r} height={h} title={t} />,
    },
    {
      key: "sessions",
      value: String(sessions),
      sub: typical === null ? "sessions" : `sessions · ~${typical} min`,
      chart: (h, t) => <SessionsChart r={r} height={h} title={t} />,
    },
    {
      key: "when",
      value: m.busiestHour === null ? "–" : hourWord(m.busiestHour),
      sub:
        m.lateShare === null
          ? "nothing yet"
          : `${percent(m.lateShare)} late night`,
      chart: (h, t) => <WhenChart r={r} height={h} title={t} />,
    },
    {
      key: "agents",
      value: percent(r.agentHelp.overall),
      sub: r.agentHelp.overall === null ? "no commits yet" : "of commits",
      chart: (h, t) => (
        <AgentHelpChart help={r.agentHelp} from={r.from} height={h} title={t} />
      ),
    },
  ];
}

/** A measure's figure and words over its chart. */
export function MeasureCell({
  view,
  height = 28,
  title,
  named = false,
}: {
  view: MeasureView;
  height?: number;
  title?: string;
  /** Say the measure's name above it (on a phone row and in Peek). */
  named?: boolean;
}) {
  return (
    <div className={styles["cell"]} data-tone={view.tone}>
      {named ? (
        <span className={styles["cellName"]}>{FORMULAS[view.key].name}</span>
      ) : null}
      <span className={styles["figureLine"]}>
        <span className={styles["figure"]}>{view.value}</span>
        <span className={styles["sub"]}>{view.sub}</span>
      </span>
      {view.chart(height, title)}
    </div>
  );
}

/* ---------- across every project ---------- */

/** Two readings of how many projects get the work, week by week. */
export function ReallyWorkingChart({
  byDays,
  byActivity,
  height,
}: {
  byDays: readonly (number | null)[];
  byActivity: readonly (number | null)[];
  height: number;
}) {
  const top = Math.max(
    2,
    ...byDays.map((v) => v ?? 0),
    ...byActivity.map((v) => v ?? 0),
  );
  const path = (values: readonly (number | null)[], w: number) =>
    values
      .map((v, i) =>
        v === null
          ? null
          : `${xOf("week", i, w).toFixed(1)},${(height - 2 - (v / top) * (height - 4)).toFixed(1)}`,
      )
      .filter(Boolean)
      .join(" ");
  return (
    <ChartFrame
      label="Projects you’re really working on, week by week, by days and by raw activity."
      unit="week"
      height={height}
      say={(w) =>
        `By days ${byDays[w]?.toFixed(1) ?? "–"} · by raw activity ${byActivity[w]?.toFixed(1) ?? "–"}`
      }
    >
      {(w) => (
        <>
          <polyline
            className={styles["lineSoft"]}
            points={path(byActivity, w)}
          />
          <polyline className={styles["lineInk"]} points={path(byDays, w)} />
        </>
      )}
    </ChartFrame>
  );
}

/** Each week's days worked, stacked by project. */
export function WhereDaysWentChart({
  projects,
  from,
  height,
}: {
  projects: readonly {
    readonly name: string;
    readonly weekDays: readonly number[];
  }[];
  from: string;
  height: number;
}) {
  const totals = Array.from({ length: WEEKS }, (_, w) =>
    projects.reduce((sum, p) => sum + (p.weekDays[w] ?? 0), 0),
  );
  const top = Math.max(7, ...totals);
  return (
    <ChartFrame
      label="Where the days went: each week’s days worked, stacked by project."
      unit="week"
      height={height}
      say={(w) => {
        const parts = projects
          .filter((p) => (p.weekDays[w] ?? 0) > 0)
          .sort((a, b) => (b.weekDays[w] ?? 0) - (a.weekDays[w] ?? 0))
          .map((p) => `${p.name} ${p.weekDays[w]}d`);
        return `${weekWord(from, w)}: ${parts.length ? parts.join(" · ") : "no days worked"}`;
      }}
    >
      {(width) => {
        const slot = width / WEEKS;
        const bar = Math.max(2, slot - 3);
        return totals.map((_, w) => {
          let y = height;
          return (
            <g key={w}>
              {projects.map((p, i) => {
                const n = p.weekDays[w] ?? 0;
                if (!n) {
                  return null;
                }
                const h = (n / top) * height;
                y -= h;
                return (
                  <rect
                    key={p.name + i}
                    className={styles[`stack${i % 4}`]}
                    x={w * slot}
                    y={y}
                    width={bar}
                    height={Math.max(1, h - 1)}
                  />
                );
              })}
            </g>
          );
        });
      }}
    </ChartFrame>
  );
}

/** Each week, every project together: days with progress, and days something went live. */
export function WentLiveChart({
  made,
  live,
  from,
  height,
}: {
  made: readonly number[];
  live: readonly number[];
  from: string;
  height: number;
}) {
  const top = Math.max(7, ...made);
  return (
    <ChartFrame
      label="Went live: each week, the days something went live beside the days with progress."
      unit="week"
      height={height}
      say={(w) =>
        `${weekWord(from, w)}: ${times(live[w] ?? 0, "day")} went live of ${made[w] ?? 0} with progress`
      }
    >
      {(width) => {
        const slot = width / WEEKS;
        const bar = Math.max(2, slot - 3);
        return made.map((n, w) => (
          <g key={w}>
            <rect
              className={styles["soft"]}
              x={w * slot}
              y={height - (n / top) * height}
              width={bar}
              height={(n / top) * height}
            />
            <rect
              className={styles["live"]}
              x={w * slot}
              y={height - ((live[w] ?? 0) / top) * height}
              width={bar}
              height={((live[w] ?? 0) / top) * height}
            />
          </g>
        ));
      }}
    </ChartFrame>
  );
}

/** One lane per kind of evidence, day by day, for a project's timeline. */
export function LaneChart({
  r,
  lane,
  label,
  height,
}: {
  r: ProjectReadings;
  lane: keyof ProjectReadings["lanes"];
  label: string;
  height: number;
}) {
  const counts = r.lanes[lane];
  const top = Math.max(1, ...counts);
  const total = counts.reduce((a, b) => a + b, 0);
  return (
    <ChartFrame
      label={`${label}: ${times(total, "time")} in twelve weeks.`}
      unit="day"
      height={height}
      title={label}
      say={(d) =>
        `${dayWord(r.from, d)}: ${counts[d] ? times(counts[d] ?? 0, "time") : "nothing"}`
      }
    >
      {(w) => {
        const step = w / DAYS;
        return (
          <>
            <line
              className={styles["base"]}
              x1={0}
              x2={w}
              y1={height - 0.5}
              y2={height - 0.5}
            />
            {counts.map((n, d) =>
              n ? (
                <rect
                  key={d}
                  className={lane === "live" ? styles["live"] : styles["ink"]}
                  x={d * step}
                  y={height - (0.35 + (0.65 * n) / top) * height}
                  width={Math.max(1, step - 1)}
                  height={(0.35 + (0.65 * n) / top) * height}
                />
              ) : null,
            )}
          </>
        );
      }}
    </ChartFrame>
  );
}
