// Results as columns: whatever the team's skills, agents and scripts posted,
// one column per check key, one cell per project. Pure, client-safe.

import {
  checkLabel,
  checkRanBy,
  checkTrend,
  type Handoff,
  type StoredCheck,
} from "@buffalo/schema";

import type { Tone } from "./contracts";

import { postedByConnection } from "@/connections/visibility";
import { CHECK_STALE_DAYS } from "@/projectImport/model";

const DAY_MS = 86_400_000;
const OPEN = new Set(["queued", "claimed"]);

export interface ResultColumn {
  readonly key: string;
  readonly label: string;
  /** Who posted the latest run in this column, e.g. "seo skill". */
  readonly by: string;
  /** True when no poster was recorded: `by` is only what was typed. */
  readonly unchecked: boolean;
  /** True when an outside system (Vercel, Stripe) posts it: private by default. */
  readonly connection: boolean;
}

export type ResultState =
  | "measured"
  | "word"
  | "running"
  | "fixing"
  | "stale"
  | "failed"
  | "none";

export interface ResultCell {
  readonly key: string;
  readonly state: ResultState;
  /** "81", "1.8 s", "pass"; empty while nothing has been measured or said. */
  readonly value: string;
  /**
   * How the last run moved. `up` is the sign of the change and so the arrow;
   * `tone` is whether that was better or worse, which depends on the check:
   * a speed that rose is up and bad.
   */
  readonly delta: {
    readonly text: string;
    readonly up: boolean;
    readonly tone: Tone;
  } | null;
  /** The last runs, oldest first, for the line under the number. */
  readonly trend: readonly number[];
  readonly tone: Tone;
  /** One short line under the number: age, who's on it, what broke. */
  readonly sub: string;
  readonly detail: string;
  readonly source: string;
  /** Who ran it: the recorded poster, or the typed name on an old record. */
  readonly runBy: string;
  /** True when no poster was recorded, so runBy is only what was typed. */
  readonly unchecked: boolean;
  /** What the poster typed, when it differs from who actually posted. */
  readonly says: string | null;
  readonly runAt: string | null;
  readonly nextStep: string | null;
  readonly better: "higher" | "lower";
  readonly max: number | null;
}

/** Every key anything has posted, founder pack and skills alike, by label. */
export function resultColumns(checks: readonly StoredCheck[]): ResultColumn[] {
  const latest = new Map<string, StoredCheck>();
  for (const check of checks) {
    const seen = latest.get(check.analysis);
    if (!seen || seen.runAt < check.runAt) {
      latest.set(check.analysis, check);
    }
  }
  return [...latest.values()]
    .map((check) => ({
      key: check.analysis,
      label: checkLabel(check),
      by: checkRanBy(check).name,
      unchecked: checkRanBy(check).unchecked,
      connection: postedByConnection(check),
    }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

function formatted(value: number, unit: string): string {
  const shown =
    Math.abs(value) >= 100 ? Math.round(value) : Math.round(value * 10) / 10;
  return unit ? `${shown} ${unit}`.replace(" %", "%") : String(shown);
}

function deltaOf(
  check: StoredCheck,
  trend: readonly number[],
): ResultCell["delta"] {
  const [previous, latest] = trend.slice(-2);
  if (previous === undefined || latest === undefined || previous === latest) {
    return null;
  }
  const change = latest - previous;
  const better = check.measure?.better ?? "higher";
  const improved = better === "higher" ? change > 0 : change < 0;
  const size = formatted(Math.abs(change), "");
  return {
    text: `${change > 0 ? "+" : "−"}${size}`,
    up: change > 0,
    tone: improved ? "good" : "bad",
  };
}

function ageWords(runAt: string, nowMs: number): string {
  const days = Math.floor((nowMs - Date.parse(runAt)) / DAY_MS);
  return days <= 0 ? "today" : days === 1 ? "yesterday" : `${days} days ago`;
}

const TONE: Record<StoredCheck["tone"], Tone> = {
  yes: "good",
  if: "waiting",
  no: "bad",
};

/** One project's cell in one column. */
export function resultCell(input: {
  readonly repo: string;
  readonly key: string;
  readonly checks: readonly StoredCheck[];
  readonly handoffs: readonly Handoff[];
  readonly nowMs: number;
}): ResultCell {
  const check = input.checks.find(
    (item) => item.repo === input.repo && item.analysis === input.key,
  );
  // The newest hand-off for this cell, the first of any tied.
  let work: Handoff | undefined;
  for (const handoff of input.handoffs) {
    if (
      handoff.repo === input.repo &&
      handoff.analysis === input.key &&
      (!work || handoff.createdAt.localeCompare(work.createdAt) > 0)
    ) {
      work = handoff;
    }
  }
  const empty: ResultCell = {
    key: input.key,
    state: "none",
    value: "",
    delta: null,
    trend: [],
    tone: "yours",
    sub: "not run yet",
    detail: "",
    source: "",
    runBy: "",
    unchecked: false,
    says: null,
    runAt: null,
    nextStep: null,
    better: "higher",
    max: null,
  };
  const ranBy = check ? checkRanBy(check) : null;
  const base: ResultCell = check
    ? {
        ...empty,
        state: check.measure ? "measured" : "word",
        value: check.measure
          ? `${formatted(check.measure.value, check.measure.unit)}${
              // A small scale reads as "3/4"; a large one is clear on its own.
              check.measure.max !== undefined && check.measure.max <= 10
                ? `/${check.measure.max}`
                : ""
            }`
          : check.verdict,
        trend: checkTrend(check).map((run) => run.value),
        delta: check.measure
          ? deltaOf(
              check,
              checkTrend(check).map((run) => run.value),
            )
          : null,
        tone: check.measure ? "ink" : TONE[check.tone],
        sub: `${ranBy?.name ?? check.runBy}${ranBy?.unchecked ? " · unchecked" : ""} · ${ageWords(check.runAt, input.nowMs)}`,
        detail: check.detail,
        source: check.source,
        runBy: ranBy?.name ?? check.runBy,
        unchecked: ranBy?.unchecked ?? false,
        says: ranBy?.says ?? null,
        runAt: check.runAt,
        nextStep: check.nextStep ?? null,
        better: check.measure?.better ?? "higher",
        max: check.measure?.max ?? null,
      }
    : empty;
  if (work && OPEN.has(work.status)) {
    const who = work.claimedBy ? `claimed by ${work.claimedBy}` : "queued";
    return {
      ...base,
      state: work.kind === "check" ? "running" : "fixing",
      value: base.value,
      tone: work.kind === "check" && !check ? "quiet" : base.tone,
      sub: work.kind === "check" ? `running · ${who}` : `fix ${who}`,
    };
  }
  if (work?.status === "failed" && (!check || work.createdAt > check.runAt)) {
    return {
      ...base,
      state: "failed",
      value: base.value,
      tone: "bad",
      sub: work.result?.summary.slice(0, 60) ?? "the run failed",
    };
  }
  if (
    check &&
    input.nowMs - Date.parse(check.runAt) >= CHECK_STALE_DAYS * DAY_MS
  ) {
    return {
      ...base,
      state: "stale",
      tone: "quiet",
      sub: `${ageWords(check.runAt, input.nowMs)} · stale`,
    };
  }
  return base;
}

/** A fall worth a person's attention: a tenth or more, the wrong way, in one run. */
export const FALL_SHARE = 0.1;

/**
 * The result on a project that fell the most, when one fell far enough to
 * become the project's next move. Being worked on already doesn't count.
 */
export function fallen(
  cells: readonly ResultCell[],
  columns: readonly ResultColumn[],
): { readonly label: string; readonly delta: string } | null {
  const falls = cells.flatMap((cell, at) => {
    const [previous, latest] = cell.trend.slice(-2);
    const column = columns[at];
    if (
      cell.state !== "measured" ||
      cell.delta?.tone !== "bad" ||
      previous === undefined ||
      latest === undefined ||
      !column
    ) {
      return [];
    }
    const share =
      Math.abs(latest - previous) /
      Math.max(Math.abs(previous), cell.max ?? 0, 1);
    return share >= FALL_SHARE
      ? [{ label: column.label, delta: cell.delta.text, share }]
      : [];
  });
  let worst: (typeof falls)[number] | undefined;
  for (const fall of falls) {
    if (!worst || fall.share > worst.share) {
      worst = fall;
    }
  }
  return worst ? { label: worst.label, delta: worst.delta } : null;
}

/** The check key typed into "Add a column", as the Grid names checks. */
export function checkKeyOf(typed: string): string {
  return typed
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** What happens next, once the agent has been asked. */
export function addedSaid(key: string): string {
  return `Your assistant will run ${key} on every project; the column appears with its first result.`;
}

/** Why the ask failed, in one line, and what to do. */
export function addFailed(key: string, cause: unknown): string {
  const name =
    cause instanceof Error || cause instanceof DOMException ? cause.name : "";
  const slow = name === "TimeoutError" || name === "AbortError";
  const message =
    cause instanceof Error && cause.message
      ? cause.message.replace(/\.$/, "")
      : "";
  const why = slow ? "it took too long" : message;
  return `Couldn’t ask your assistant to run ${key}${why ? `: ${why}` : ""}. Try again.`;
}
