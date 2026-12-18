import type { ProjectReadings } from "./readings";

// What one Projects row says (12/16, redrawn dense on 12/18): each cell a
// number worked out from the project's own readings, with the line past
// which it asks for attention. Facts, never advice. Pure, so tests hold it.

/** Progress days not yet live past which Unshipped asks for a look. */
export const UNSHIPPED_AFTER = 5;
/** Pace under this share of usual asks for a look. */
export const PACE_LOW = 0.5;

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
  /** Whole days since anything went live; null with no such source or none in the window. */
  readonly sinceLive: number | null;
  /** This week ÷ the average of the last four; null too early to tell. */
  readonly pace: number | null;
  /** People a site's analytics counted, this week and last; null without one. */
  readonly reached: WeekCount | null;
  /** Days something sold, this week and last; null without a payments source. */
  readonly sold: WeekCount | null;
}

export type BoardReading = Pick<
  ProjectReadings,
  "lanes" | "reached" | "reports" | "connected"
> & {
  readonly measures: Pick<ProjectReadings["measures"], "days" | "pace">;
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

/** The last day anything went live, as an index into the window; -1 with none. */
function lastLive(r: BoardReading): number {
  const live = r.lanes.live;
  for (let day = live.length - 1; day >= 0; day -= 1) {
    if ((live[day] ?? 0) > 0) {
      return day;
    }
  }
  return -1;
}

export function boardCells(r: BoardReading): BoardCells {
  const progress = r.reports.progress;
  const last = r.reports.live ? lastLive(r) : -1;
  return {
    // Progress days after the last day anything went live.
    unshipped: r.reports.live ? sum(r.measures.days.slice(last + 1)) : null,
    sinceLive: last === -1 ? null : r.lanes.live.length - 1 - last,
    pace: progress ? (r.measures.pace.at(-1) ?? null) : null,
    reached: r.connected.includes("analytics") ? weeks(r.reached) : null,
    sold: r.connected.includes("payments") ? weeks(r.lanes.sold) : null,
  };
}
