import { describeAge, type Freshness } from "./freshness";

/**
 * A Statement is Evidence that is kept true: one dated thing a Record says
 * about its subject, who stands behind it, and when it was last checked. It
 * fades as the check ages and is never hidden for being old.
 *
 * Pure and client-safe. Statements are computed from the stores that already
 * hold the evidence (the Grid's nightly import and agent checks today); this
 * module adds no storage.
 */

/**
 * Where a statement comes from. The first four are re-checked by a machine.
 * `exchange` is what the other side of an Exchange did or said, `credit` is a
 * project engagement both sides kept, and `you` is what the owner said about
 * themselves; all three hold until re-said, and fade.
 */
export type StatementSource =
  | "site"
  | "github"
  | "deploy"
  | "agent-check"
  | "exchange"
  | "credit"
  | "you";

/** The six kinds of fact a person's Record holds. */
export type FactKind = "work" | "skill" | "paper" | "tie" | "term" | "want";

export interface Statement {
  /** Stable across re-checks, so a reader can tell one statement over time. */
  readonly id: string;
  /** The project or person it is about, in the words to show. */
  readonly about: string;
  /** The statement itself, as one sentence. */
  readonly says: string;
  readonly source: StatementSource;
  /** Which part of the Record it belongs to. Work when absent. */
  readonly kind?: FactKind;
  /** Who makes it true: "GitHub", "Buffalo Projects read the site", "Claude". */
  readonly standsBehind: string;
  /** When the thing it describes happened. Milliseconds since the epoch. */
  readonly saidAt: number;
  /** When it was last confirmed still true. Never earlier than `saidAt`. */
  readonly checkedAt: number;
  /** False when the latest check found the opposite (a site that stopped answering). */
  readonly holds: boolean;
  /** True when buyers or numbers behind it were simulated. */
  readonly simulated?: boolean;
}

/** After this many days unchecked a statement is faded: shown, but as old. */
export const STATEMENT_FADES_DAYS = 30;

export interface Standing {
  readonly checked: Freshness;
  /** 1 when checked today, falling to 0.4 once faded. For opacity or weight. */
  readonly weight: number;
  readonly faded: boolean;
}

/** How much a statement can be leaned on right now. */
export function standing(statement: Statement, nowMs: number): Standing {
  const checked = describeAge(statement.checkedAt, nowMs) ?? {
    tone: "stale",
    days: Number.POSITIVE_INFINITY,
    ago: "never",
    date: "",
  };
  const faded = checked.days >= STATEMENT_FADES_DAYS;
  const weight = faded
    ? 0.4
    : Math.round((1 - (checked.days / STATEMENT_FADES_DAYS) * 0.5) * 100) / 100;
  return { checked, weight, faded };
}

/**
 * The order a Record reads in: what holds before what broke, freshest check
 * first, and faded statements last.
 */
export function byStanding(
  statements: readonly Statement[],
  nowMs: number,
): Statement[] {
  return [...statements].sort((a, b) => {
    const fadedA = standing(a, nowMs).faded;
    const fadedB = standing(b, nowMs).faded;
    if (fadedA !== fadedB) {
      return fadedA ? 1 : -1;
    }
    if (a.holds !== b.holds) {
      return a.holds ? -1 : 1;
    }
    return b.checkedAt - a.checkedAt;
  });
}
