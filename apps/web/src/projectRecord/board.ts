import type { HealthPart, HealthUrgent } from "./health";
import { QUIET_DAYS } from "./measures";
import type { ProjectReadings } from "./readings";

// What one Projects row says (12/16, the board as an action list): each cell
// a number worked out from the project's own readings, with the line past
// which it asks for attention. Facts, never advice. Pure, so tests hold it.

/** Progress days not yet live past which Unshipped asks for a look. */
export const UNSHIPPED_AFTER = 5;
/** Days left before quiet at or under which Goes quiet asks for a look. */
export const QUIET_SOON = 3;
/** Pace under this share of usual asks for a look. */
export const PACE_LOW = 0.5;

export type HealthState = "on-track" | "at-risk" | "off-track" | "unscored";

export const HEALTH_WORDS: Readonly<Record<HealthState, string>> = {
  "on-track": "On track",
  "at-risk": "At risk",
  "off-track": "Off track",
  unscored: "Not scored yet",
};

/** A count this week beside the week before. */
export interface WeekCount {
  readonly week: number;
  readonly before: number;
}

export interface BoardCells {
  /**
   * Days with progress since the last day something went live; null when no
   * source can say what went live.
   */
  readonly unshipped: number | null;
  /** Days left before 14 quiet days; 0 once quiet; null with no progress source. */
  readonly toQuiet: number | null;
  /** Whole days since progress; null with none in the window. */
  readonly sinceProgress: number | null;
  /** This week ÷ the average of the last four; null too early to tell. */
  readonly pace: number | null;
  /** People a site's analytics counted, this week and last; null without one. */
  readonly reached: WeekCount | null;
  /** Days something sold, this week and last; null without a payments source. */
  readonly sold: WeekCount | null;
  readonly health: {
    readonly state: HealthState;
    /** The expected part scoring lowest, in its own words; null with none scored. */
    readonly weakest: string | null;
    readonly score: number | null;
  };
}

export type BoardReading = Pick<
  ProjectReadings,
  "lanes" | "reached" | "sinceEvidence" | "reports" | "connected"
> & {
  readonly measures: Pick<ProjectReadings["measures"], "days" | "pace">;
  readonly health: {
    readonly score: number | null;
    readonly urgent: readonly Pick<HealthUrgent, "why">[];
    readonly parts: readonly Pick<HealthPart, "label" | "expected" | "score">[];
  };
};

const sum = (values: readonly number[]) =>
  values.reduce((total, n) => total + n, 0);

/** The last seven entries and the seven before, from a daily series. */
function weeks(daily: readonly number[]): WeekCount {
  return {
    week: sum(daily.slice(-7)),
    before: sum(daily.slice(-14, -7)),
  };
}

/** Progress days after the last day anything went live. */
function unshippedOf(r: BoardReading): number | null {
  if (!r.reports.live) {
    return null;
  }
  const live = r.lanes.live;
  let last = -1;
  for (let day = live.length - 1; day >= 0; day -= 1) {
    if ((live[day] ?? 0) > 0) {
      last = day;
      break;
    }
  }
  return sum(r.measures.days.slice(last + 1));
}

/**
 * The state is read from facts the health score already found, never a cut
 * of the score (its bars are set so few reach them): quiet or a broken
 * source is off track, slowing or a missing source is at risk.
 */
function healthOf(r: BoardReading): BoardCells["health"] {
  const { score, urgent, parts } = r.health;
  const weakest =
    parts
      .filter((part) => part.expected && part.score !== null)
      .sort((a, b) => (a.score ?? 0) - (b.score ?? 0))[0]?.label ?? null;
  if (score === null) {
    return { state: "unscored", weakest: null, score };
  }
  const why = new Set(urgent.map((item) => item.why));
  const state =
    why.has("quiet") || why.has("broken")
      ? "off-track"
      : why.has("slowing") || why.has("not-connected")
        ? "at-risk"
        : "on-track";
  return { state, weakest, score };
}

export function boardCells(r: BoardReading): BoardCells {
  const progress = r.reports.progress;
  return {
    unshipped: unshippedOf(r),
    toQuiet: progress
      ? Math.max(0, QUIET_DAYS - (r.sinceEvidence ?? QUIET_DAYS))
      : null,
    sinceProgress: progress ? r.sinceEvidence : null,
    pace: progress ? (r.measures.pace.at(-1) ?? null) : null,
    reached: r.connected.includes("analytics") ? weeks(r.reached) : null,
    sold: r.connected.includes("payments") ? weeks(r.lanes.sold) : null,
    health: healthOf(r),
  };
}
