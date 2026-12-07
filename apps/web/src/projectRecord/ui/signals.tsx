"use client";

// The record's visual vocabulary. Every screen says a project's condition,
// stage, health, open work, momentum and what changed with these marks, so a
// founder learns them once and reads 100 projects the way they read one.

import {
  checkDataSchema,
  severityDataSchema,
  type RecordEvent,
  type Severity,
} from "@buffalo/schema";

import type { PortfolioRowView, Stage } from "../contracts";
import { checkName } from "../contracts";

import styles from "./Signals.module.css";
import { ago, plural, STAGE_WORD } from "./words";

type State = PortfolioRowView["state"];

/* Condition: the one word for where a project stands with you. */

export type Condition =
  | "decide"
  | "failing"
  | "risk"
  | "stalled"
  | "moving"
  | "steady"
  | "paused"
  | "archived";

export const CONDITIONS: readonly Condition[] = [
  "decide",
  "failing",
  "risk",
  "stalled",
  "moving",
  "steady",
  "paused",
  "archived",
];

export const CONDITION_WORD: Readonly<Record<Condition, string>> = {
  decide: "Your call",
  failing: "Failing",
  risk: "At risk",
  stalled: "Stalled",
  moving: "Moving",
  steady: "Steady",
  paused: "Paused",
  archived: "Archived",
};

/** What a condition means, for its hover. */
export const CONDITION_MEANS: Readonly<Record<Condition, string>> = {
  decide: "A question or proposal waits on a person",
  failing: "A real check is failing",
  risk: "Serious work nobody has taken for a day",
  stalled: "Nothing has moved in two weeks",
  moving: "Something moved this week",
  steady: "Nothing urgent, nothing new this week",
  paused: "Paused",
  archived: "Archived",
};

export function conditionOf(row: PortfolioRowView): Condition {
  if (row.project.status !== "active") {
    return row.project.status;
  }
  const why = new Set(row.state.attention.map((a) => a.why));
  if (why.has("needs-person")) {
    return "decide";
  }
  if (why.has("failing")) {
    return "failing";
  }
  if (why.has("unclaimed")) {
    return "risk";
  }
  if (why.has("quiet")) {
    return "stalled";
  }
  return row.state.activity.slice(-7).some((n) => n > 0) ? "moving" : "steady";
}

export function ConditionMark({ condition }: { condition: Condition }) {
  return (
    <span
      className={styles["condition"]}
      data-condition={condition}
      title={CONDITION_MEANS[condition]}
    >
      <span className={styles["dot"]} aria-hidden />
      {CONDITION_WORD[condition]}
    </span>
  );
}

/* Stage: five rungs, lit as far as the evidence reaches. */

const STAGES: readonly Stage[] = ["idea", "building", "live", "used", "paid"];

export function stageRank(stage: Stage): number {
  return STAGES.indexOf(stage);
}

export function StageMark({ stage }: { stage: Stage }) {
  const reached = stageRank(stage);
  return (
    <span className={styles["stage"]} title={`Stage: ${STAGE_WORD[stage]}`}>
      <span className={styles["rungs"]} aria-hidden>
        {STAGES.map((rung, index) => (
          <span
            key={rung}
            className={styles["rung"]}
            data-on={index <= reached ? "" : undefined}
          />
        ))}
      </span>
      {STAGE_WORD[stage]}
    </span>
  );
}

/* Health: real checks only, one pip each. Opinions never color it. */

export function realChecks(state: State) {
  return state.checks.filter((check) => !check.simulated);
}

export function HealthMark({ state }: { state: State }) {
  const checks = realChecks(state);
  if (!checks.length) {
    return <span className={styles["none"]}>No checks</span>;
  }
  const failing = checks.filter((c) => c.result === "fail");
  const warning = checks.filter((c) => c.result === "warn").length;
  const said = failing.length
    ? `${failing.map((c) => checkName(c.name)).join(", ")} failing`
    : warning
      ? `${warning} to watch`
      : "All pass";
  return (
    <span
      className={styles["health"]}
      title={checks.map((c) => c.title).join("\n")}
    >
      <span className={styles["pips"]} aria-hidden>
        {checks.map((check) => (
          <span
            key={check.name}
            className={styles["pip"]}
            data-result={check.result}
          />
        ))}
      </span>
      <span data-tone={failing.length ? "fail" : undefined}>{said}</span>
    </span>
  );
}

/* Work: open findings and tasks as one bar split by severity. */

export const SEVERITIES: readonly (Severity | "unrated")[] = [
  "critical",
  "high",
  "medium",
  "low",
  "info",
  "unrated",
];

export const SEVERITY_RANK: Readonly<Record<Severity | "unrated", number>> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
  info: 4,
  unrated: 5,
};

export function openCount(state: State): number {
  return SEVERITIES.reduce((n, s) => n + (state.openBySeverity[s] ?? 0), 0);
}

export function seriousCount(state: State): number {
  return (
    (state.openBySeverity.critical ?? 0) + (state.openBySeverity.high ?? 0)
  );
}

export function WorkMark({ state }: { state: State }) {
  const total = openCount(state);
  if (!total) {
    return <span className={styles["none"]}>Clear</span>;
  }
  const serious = seriousCount(state);
  return (
    <span
      className={styles["work"]}
      title={SEVERITIES.filter((s) => state.openBySeverity[s])
        .map((s) => `${state.openBySeverity[s]} ${s}`)
        .join(", ")}
    >
      <span className={styles["bar"]} aria-hidden>
        {SEVERITIES.map((s) =>
          state.openBySeverity[s] ? (
            <span
              key={s}
              className={styles["part"]}
              data-severity={s}
              style={{ flexGrow: state.openBySeverity[s] }}
            />
          ) : null,
        )}
      </span>
      <span className={styles["figure"]}>{total}</span>
      {serious ? <span data-tone="fail">{serious} serious</span> : null}
    </span>
  );
}

/* Momentum: two weeks of activity, today on the right, and when it last moved. */

export function PulseMark({ state }: { state: State }) {
  const days = state.activity;
  const peak = Math.max(1, ...days);
  return (
    <span className={styles["pulse"]}>
      <svg
        className={styles["spark"]}
        viewBox="0 0 56 16"
        preserveAspectRatio="none"
        aria-hidden
      >
        {days.map((count, index) => {
          const height = count ? Math.max(2, (count / peak) * 16) : 1;
          return (
            <rect
              key={`day-${13 - index}`}
              x={index * 4}
              y={16 - height}
              width={3}
              height={height}
              data-empty={count ? undefined : ""}
            />
          );
        })}
      </svg>
      <span
        className={styles["when"]}
        data-tone={state.quiet ? "quiet" : undefined}
      >
        {ago(state.lastMovementAt)}
      </span>
    </span>
  );
}

/* Change: what others did since you looked, reduced to what a person reads. */

export interface Change {
  readonly total: number;
  readonly serious: number;
  readonly failed: number;
  readonly decided: number;
  readonly said: number;
}

export const NO_CHANGE: Change = {
  total: 0,
  serious: 0,
  failed: 0,
  decided: 0,
  said: 0,
};

export function changeOf(events: readonly RecordEvent[]): Change {
  let serious = 0;
  let failed = 0;
  let decided = 0;
  let said = 0;
  for (const event of events) {
    if (event.kind === "finding") {
      const severity = severityDataSchema.safeParse(event.data).data?.severity;
      if (severity === "critical" || severity === "high") {
        serious += 1;
      }
    } else if (event.kind === "check") {
      const check = checkDataSchema.safeParse(event.data).data;
      if (check?.result === "fail" && !check.simulated) {
        failed += 1;
      }
    } else if (event.kind === "decision") {
      decided += 1;
    } else if (event.kind === "note" && event.actor.kind === "person") {
      said += 1;
    }
  }
  return { total: events.length, serious, failed, decided, said };
}

export function ChangeMark({ change }: { change: Change }) {
  if (!change.total) {
    return <span className={styles["none"]}>Nothing new</span>;
  }
  const parts = [
    change.failed ? { tone: "fail", text: `${change.failed} failed` } : null,
    change.serious ? { tone: "fail", text: `${change.serious} serious` } : null,
    change.decided ? { tone: "", text: `${change.decided} decided` } : null,
    change.said ? { tone: "", text: plural(change.said, "update") } : null,
  ].filter((part) => part !== null);
  return (
    <span className={styles["change"]} title="New since you looked">
      <span className={styles["fresh"]}>+{change.total} new</span>
      {parts.slice(0, 1).map((part) => (
        <span key={part.text} data-tone={part.tone || undefined}>
          {part.text}
        </span>
      ))}
    </span>
  );
}
