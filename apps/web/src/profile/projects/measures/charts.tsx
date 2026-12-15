"use client";

import type { ReactNode } from "react";

import styles from "./measures.module.css";
import {
  dayWord,
  countsWords,
  evidenceRecords,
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

import {
  DayStrip,
  HeatGrid,
  LineChart,
  ShareArea,
  SinceBullet,
  WeekBars,
} from "@/components/patterns/Chart";
import {
  EmptySlot,
  EvidenceBody,
  EvidenceTip,
} from "@/components/patterns/Instrument";
import {
  agentMark,
  FILLS_LIVE,
  FILLS_PROGRESS,
  FILLS_SAVED,
  FILLS_WORDS,
  type Marked,
} from "@/profile/marks";
import { QUIET_DAYS } from "@/projectRecord/measures";
import type { ProjectReadings } from "@/projectRecord/readings";

/*
 * Our own measures, each drawn with one of the six shared charts
 * (components/patterns/Chart): the same chart for a measure wherever it
 * appears (the table, Peek, the project page). Every mark is read from a
 * connected source; nothing here is typed.
 */

export { CrosshairProvider } from "@/components/patterns/Chart";

/* ---------- a measure's value and chart ---------- */

export interface MeasureView {
  readonly key: MeasureKey;
  readonly value: string;
  /** Said under the value where the measure is named (Peek, a phone row). */
  readonly sub: string;
  /** Marks said in place of the unit's names where there's room (agents). */
  readonly marks?: readonly Marked[] | undefined;
  /** Amber: slower than usual, or quiet for fourteen days or more. */
  readonly tone?: "warn" | undefined;
  readonly chart: (height: number, title?: string) => ReactNode;
  /**
   * No connected source can report this measure: the sources that would.
   * The cell shows the empty slot naming them, never the value.
   */
  readonly empty?: readonly Marked[] | undefined;
  /** The empty slot's one line in a cell. */
  readonly emptyWords?: string | undefined;
  /** What the value is made of, for an EvidenceTip. */
  readonly evidence: MeasureEvidence;
}

export interface MeasureEvidence {
  /** The number named for a screen reader: "Days worked, 25 of 28". */
  readonly label: string;
  readonly head: string;
  readonly records: ReturnType<typeof evidenceRecords>;
}

/** Days since the last evidence, said short: "today", "3d". */
export function sinceWord(days: number | null): string {
  return days === null ? "–" : days === 0 ? "today" : `${days}d`;
}

/** Every measure of one project, in the table's order. */
export function measureViews(r: ProjectReadings): readonly MeasureView[] {
  const m = r.measures;
  const pace = m.pace.at(-1) ?? null;
  const live = m.happened.reduce((total, w) => total + w.live, 0);
  const sessions = m.sessions.reduce((a, b) => a + b, 0);
  const typical = typicalMinutes(m.sessionMinutes);
  // Agent help counts only once a repository has commits to count.
  const help = r.agentHelp.overall === null ? null : r.agentHelp;
  const agentNames = help?.agents.map((a) => a.agent).join(", ");
  const h = r.health;
  const views: Omit<MeasureView, "evidence">[] = [
    {
      key: "health",
      value: h.score === null ? "–" : String(h.score),
      sub: h.score === null ? "scored from Building" : "of 100",
      tone: h.score !== null && h.score < 40 ? "warn" : undefined,
      chart: (height, title) => (
        <LineChart
          label={`Health: ${h.score === null ? "not scored yet" : `${h.score} of 100`}.`}
          values={h.weeks}
          usual={50}
          unit="week"
          height={height}
          title={title}
          tip={(w) => {
            const score = h.weeks[w] ?? null;
            return {
              when: weekWord(r.from, w),
              value: score === null ? "Not scored" : `${score} of 100`,
            };
          }}
        />
      ),
    },
    {
      key: "days",
      value: `${m.daysWorked}/28`,
      sub: "days with progress",
      chart: (height, title) => (
        <DayStrip
          label={`Days worked: ${m.daysWorked} of the last 28 days had progress.`}
          values={m.days}
          height={height}
          title={title}
          tip={(d) => ({
            when: dayWord(r.from, d),
            value: m.days[d] ? "Progress read" : "Nothing read",
          })}
        />
      ),
    },
    {
      key: "pace",
      value: pace === null ? "–" : `${pace.toFixed(2)}×`,
      sub: paceWord(pace),
      tone: pace !== null && pace < 0.9 ? "warn" : undefined,
      chart: (height, title) => (
        <LineChart
          label={`Pace: ${pace === null ? "too early to tell" : `${pace.toFixed(2)}×, ${paceWord(pace)}`}.`}
          values={m.pace}
          height={height}
          title={title}
          tip={(d) => {
            const p = m.pace[d] ?? null;
            return {
              when: dayWord(r.from, d),
              value: p === null ? "Too early to tell" : `${p.toFixed(2)}×`,
            };
          }}
        />
      ),
    },
    {
      key: "happened",
      value: String(live),
      sub:
        m.wentLive === null
          ? "days went live"
          : `went live · ${percent(m.wentLive)} of work days`,
      chart: (height, title) => (
        <WeekBars
          label={`Went live: ${times(live, "day")} something went live in twelve weeks.`}
          values={m.happened.map((w) => w.live)}
          behind={m.happened.map((w) => w.made)}
          max={7}
          height={height}
          title={title}
          tip={(w) => {
            const week = m.happened[w];
            if (!week) {
              return null;
            }
            const parts = [`${week.live} of ${week.made} work days went live`];
            if (week.sold) {
              parts.push(`${week.sold} sold`);
            }
            return { when: weekWord(r.from, w), value: parts.join(" · ") };
          }}
        />
      ),
    },
    {
      key: "agents",
      value: help ? percent(help.overall) : "–",
      marks: help?.agents.map((a) => agentMark(a.agent)),
      sub: help
        ? agentNames
          ? `with ${agentNames}`
          : "no agent named"
        : r.connected.includes("repo")
          ? "no commits yet"
          : "needs GitHub",
      chart: (height, title) =>
        help ? (
          <ShareArea
            label={`Agent help: ${percent(help.overall)} of the saved work had an AI agent as co-author${agentNames ? ` (${agentNames})` : ""}.`}
            values={help.share}
            height={height}
            title={title}
            tip={(w) => ({
              when: weekWord(r.from, w),
              value:
                help.share[w] === null || help.share[w] === undefined
                  ? "Nothing saved"
                  : `${percent(help.share[w] ?? null)} · ${help.agentCommits[w] ?? 0} of ${help.commits[w] ?? 0}`,
            })}
          />
        ) : (
          <span
            className={styles["none"]}
            role="img"
            aria-label="Agent help: nothing saved in twelve weeks."
            style={{ height }}
          />
        ),
    },
    {
      key: "sessions",
      value: String(sessions),
      sub: typical === null ? "sessions" : `sessions · ~${typical} min`,
      chart: (height, title) => (
        <WeekBars
          label={`Work sessions: ${sessions} in twelve weeks.`}
          values={m.sessions}
          tone="base"
          height={height}
          title={title}
          tip={(w) => {
            const minutes = m.sessionMinutes[w];
            return {
              when: weekWord(r.from, w),
              value: `${times(m.sessions[w] ?? 0, "session")}${minutes ? `, ~${minutes} min each` : ""}`,
            };
          }}
        />
      ),
    },
    {
      key: "when",
      value: m.busiestHour === null ? "–" : hourWord(m.busiestHour),
      sub:
        m.lateShare === null
          ? "nothing yet"
          : `busiest · ${percent(m.lateShare)} late night`,
      chart: (height, title) => (
        <HeatGrid
          label={`When you work: busiest at ${m.busiestHour === null ? "no hour yet" : hourWord(m.busiestHour)}, ${percent(m.lateShare)} late at night.`}
          cells={m.when}
          height={height}
          title={title}
          tip={(row, hour) => {
            const n = m.when[row]?.[hour] ?? 0;
            return {
              when: `${WEEKDAYS[row]}, ${hourWord(hour)}`,
              value: n ? times(n, "time") : "Nothing",
            };
          }}
        />
      ),
    },
    {
      key: "quiet",
      value: sinceWord(r.sinceEvidence),
      sub: r.sinceEvidence === null ? "nothing read" : "since progress",
      tone:
        r.sinceEvidence !== null && r.sinceEvidence >= QUIET_DAYS
          ? "warn"
          : undefined,
      chart: (height, title) => (
        <SinceBullet
          label={
            r.sinceEvidence === null
              ? "Quiet: nothing read yet."
              : `Quiet: ${times(r.sinceEvidence, "day")} since progress was read.`
          }
          days={r.sinceEvidence}
          after={QUIET_DAYS}
          height={height}
          title={title}
          tip={
            r.sinceEvidence === null
              ? null
              : {
                  when: r.lastEvidenceAt
                    ? `Last progress ${dayWord(r.from, 83 - r.sinceEvidence)}`
                    : "Nothing read",
                  value: `${times(r.sinceEvidence, "day")} quiet · amber at ${QUIET_DAYS}`,
                }
          }
        />
      ),
    },
  ];
  const ev = r.evidence;
  const thisWeek = m.weekDays.at(-1) ?? 0;
  const said: Record<
    Exclude<MeasureKey, "health">,
    { head: string; from: keyof typeof ev }
  > = {
    days: {
      head: `${m.daysWorked} of 28 days: ${countsWords(ev.days28)}`,
      from: "days28",
    },
    pace: {
      head: `${times(thisWeek, "day")} with progress this week: ${countsWords(ev.week)}`,
      from: "week",
    },
    happened: {
      head: `${times(live, "day")} went live in 12 weeks: ${countsWords(ev.live)}`,
      from: "live",
    },
    agents: {
      head: help
        ? `${help.agentCommits.reduce((a, b) => a + b, 0)} of ${help.commits.reduce((a, b) => a + b, 0)} saved with an agent${agentNames ? ` (${help.agents.map((a) => `${a.agent} ${a.commits}`).join(", ")})` : ""}`
        : "Nothing saved in 12 weeks",
      from: "saved",
    },
    sessions: {
      head: `${times(sessions, "session")} in 12 weeks: ${countsWords(ev.all)}`,
      from: "all",
    },
    when: {
      head: `${m.busiestHour === null ? "No busiest hour yet" : `Busiest at ${hourWord(m.busiestHour)}`}: ${countsWords(ev.all)}`,
      from: "all",
    },
    quiet: {
      head:
        r.lastEvidenceAt === null
          ? "Nothing read in 12 weeks"
          : `Last progress ${dayWord(r.from, 83 - (r.sinceEvidence ?? 0))}`,
      from: "all",
    },
  };
  // Health is made of its checks: the few costing it most, with the points.
  const healthEvidence = {
    head:
      h.score === null
        ? "Scored from Building, against its Stage"
        : h.urgent.length
          ? `${h.score} of 100 against its Stage; costing it most:`
          : `${h.score} of 100 against its Stage; nothing urgent`,
    records: h.urgent.slice(0, 3).map((item, index) => ({
      key: `${item.part}:${index}`,
      title: item.fact,
      when: `−${item.points} pts`,
      href: null,
    })),
  };
  return views.map((base) => {
    const view: MeasureView = {
      ...base,
      evidence: {
        label: `${FORMULAS[base.key].name}, ${base.value}: what it is made of`,
        ...(base.key === "health"
          ? healthEvidence
          : {
              head: said[base.key].head,
              records: evidenceRecords(ev[said[base.key].from]),
            }),
      },
    };
    const need = needOf(view.key);
    return need === null || r.reports[need]
      ? view
      : {
          ...view,
          value: "–",
          tone: undefined,
          empty: FILLS[need],
          emptyWords: FILLS_WORDS[need],
        };
  });
}

const FILLS = {
  live: FILLS_LIVE,
  progress: FILLS_PROGRESS,
  saved: FILLS_SAVED,
} as const;

/** Which report a measure needs from a connected source. */
function needOf(key: MeasureKey): keyof ProjectReadings["reports"] | null {
  // Health has its own "scored from Building"; it never waits on one source.
  if (key === "health") {
    return null;
  }
  return key === "happened" ? "live" : key === "agents" ? "saved" : "progress";
}

/** A measure's value over its chart, named above it in Peek and on a phone. */
export function MeasureCell({
  view,
  height = 28,
  title,
  named = false,
  compact = false,
  changed = false,
}: {
  view: MeasureView;
  height?: number;
  title?: string;
  named?: boolean;
  /** A phone row: the name and value only, no words under them. */
  compact?: boolean;
  /** Something arrived here since the last look: outlined once. */
  changed?: boolean;
}) {
  return (
    <div
      className={styles["cell"]}
      data-tone={view.tone}
      data-changed={changed ? "" : undefined}
    >
      {named ? (
        <span className={styles["cellName"]}>{FORMULAS[view.key].name}</span>
      ) : null}
      {view.empty ? (
        <EmptySlot sources={view.empty} size="cell" words={view.emptyWords} />
      ) : (
        <>
          <span className={styles["figureLine"]}>
            <span className={styles["figure"]}>
              <EvidenceTip label={view.evidence.label} value={view.value}>
                <EvidenceBody
                  head={view.evidence.head}
                  records={view.evidence.records}
                />
              </EvidenceTip>
            </span>
            {named && !compact ? (
              <span className={styles["sub"]}>{view.sub}</span>
            ) : null}
          </span>
          {view.chart(height, title)}
        </>
      )}
    </div>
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
  const total = counts.reduce((a, b) => a + b, 0);
  return (
    <DayStrip
      label={`${label}: ${times(total, "time")} in twelve weeks.`}
      values={counts}
      scaled
      height={height}
      title={label}
      tip={(d) => ({
        when: dayWord(r.from, d),
        value: counts[d] ? times(counts[d] ?? 0, "time") : "Nothing",
      })}
    />
  );
}
