/**
 * Geometry for marks drawn from a record, where one square is one counted
 * thing. Pure: every function returns SVG path data in its own coordinate
 * space and never reads the DOM, so the same marks render on any surface.
 */

/** Days with at least this many commits step up one tone. Shared by every calendar. */
export const COMMIT_TONE_THRESHOLDS = [1, 10, 30] as const;

export type CommitTone = 0 | 1 | 2 | 3;

export function commitTone(count: number): CommitTone {
  const [some, many, most] = COMMIT_TONE_THRESHOLDS;
  if (count >= most) {
    return 3;
  }
  if (count >= many) {
    return 2;
  }
  return count >= some ? 1 : 0;
}

const DAYS_PER_WEEK = 7;

function round(value: number): number {
  return Math.round(value * 10) / 10;
}

function rectangle(x: number, y: number, width: number, height: number) {
  return `M${round(x)} ${round(y)}h${round(width)}v${round(height)}h${-round(width)}Z`;
}

export interface StackOptions {
  readonly width: number;
  /** Side of one square. */
  readonly cell: number;
  readonly gap: number;
  /** Squares placed side by side inside one day. */
  readonly columnsPerDay: number;
  /** Extra space between weeks; zero draws the days evenly. */
  readonly weekGap: number;
  /** Trailing days drawn as the latest group. */
  readonly latestDays: number;
}

export interface StackMarks {
  readonly width: number;
  readonly height: number;
  readonly earlier: string;
  readonly latest: string;
  readonly baseline: string;
}

const BASELINE_OFFSET = 4;
const BASELINE_THICKNESS = 1.5;

/** One square per counted thing, stacked upward by day. */
export function stackMarks(
  series: readonly number[],
  options: StackOptions,
): StackMarks {
  const { width, cell, gap, columnsPerDay, weekGap, latestDays } = options;
  const pitch = cell + gap;
  const weekBreaks = weekGap
    ? Math.floor(Math.max(series.length - 1, 0) / DAYS_PER_WEEK)
    : 0;
  const dayPitch = (width - weekBreaks * weekGap) / Math.max(series.length, 1);
  const dayWidth = columnsPerDay * pitch - gap;
  const rows = Math.max(
    1,
    ...series.map((count) => Math.ceil(count / columnsPerDay)),
  );
  const stackHeight = rows * pitch - gap;
  const latestFrom = series.length - latestDays;
  let earlier = "";
  let latest = "";
  let baseline = "";
  series.forEach((count, day) => {
    const left =
      day * dayPitch +
      (weekGap ? Math.floor(day / DAYS_PER_WEEK) * weekGap : 0);
    baseline += rectangle(
      left,
      stackHeight + BASELINE_OFFSET,
      dayWidth,
      BASELINE_THICKNESS,
    );
    for (let index = 0; index < count; index += 1) {
      const path = rectangle(
        left + (index % columnsPerDay) * pitch,
        stackHeight - (Math.floor(index / columnsPerDay) + 1) * pitch + gap,
        cell,
        cell,
      );
      if (day >= latestFrom) {
        latest += path;
      } else {
        earlier += path;
      }
    }
  });
  return {
    width,
    height: round(stackHeight + BASELINE_OFFSET + BASELINE_THICKNESS),
    earlier,
    latest,
    baseline,
  };
}

export interface CalendarMarks {
  readonly width: number;
  readonly height: number;
  /** Path data per tone, indexed by `CommitTone`. */
  readonly tones: readonly [string, string, string, string];
}

/** A square per day, a row per week, toned by the shared thresholds. */
export function calendarMarks(
  series: readonly number[],
  width: number,
  gap = 4,
): CalendarMarks {
  const cell = (width - (DAYS_PER_WEEK - 1) * gap) / DAYS_PER_WEEK;
  const pitch = cell + gap;
  const tones: [string, string, string, string] = ["", "", "", ""];
  series.forEach((count, day) => {
    tones[commitTone(count)] += rectangle(
      (day % DAYS_PER_WEEK) * pitch,
      Math.floor(day / DAYS_PER_WEEK) * pitch,
      cell,
      cell,
    );
  });
  const rows = Math.max(1, Math.ceil(series.length / DAYS_PER_WEEK));
  return { width, height: round(rows * pitch - gap), tones };
}

export interface SkylineOptions {
  readonly width: number;
  /** How many counted things one square stands for. */
  readonly perSquare: number;
  /** Vertical distance between squares, including the gap. */
  readonly rowPitch: number;
  readonly latestDays: number;
}

export interface SkylineMarks {
  readonly width: number;
  readonly height: number;
  readonly earlier: string;
  readonly latest: string;
  readonly ground: string;
}

const SKYLINE_COLUMN_GAP = 0.7;
const SKYLINE_MAX_CELL = 3;

/** A long series as a horizon: one narrow column per day. */
export function skylineMarks(
  series: readonly number[],
  options: SkylineOptions,
): SkylineMarks {
  const { width, perSquare, rowPitch, latestDays } = options;
  const dayPitch = width / Math.max(series.length, 1);
  const cell = Math.min(SKYLINE_MAX_CELL, dayPitch - SKYLINE_COLUMN_GAP);
  const rows = Math.max(
    1,
    ...series.map((count) => Math.ceil(count / perSquare)),
  );
  const top = rows * rowPitch;
  const latestFrom = series.length - latestDays;
  let earlier = "";
  let latest = "";
  series.forEach((count, day) => {
    const squares = Math.ceil(count / perSquare);
    for (let index = 0; index < squares; index += 1) {
      const path = rectangle(
        day * dayPitch,
        top - (index + 1) * rowPitch,
        cell,
        rowPitch - 1,
      );
      if (day >= latestFrom) {
        latest += path;
      } else {
        earlier += path;
      }
    }
  });
  return {
    width,
    height: round(top + BASELINE_OFFSET),
    earlier,
    latest,
    ground: rectangle(0, top + 1.5, width, BASELINE_THICKNESS),
  };
}

export interface UnitOptions {
  readonly width: number;
  readonly columns: number;
  readonly gap: number;
}

export interface UnitMarks {
  readonly width: number;
  readonly height: number;
  readonly filled: string;
  readonly empty: string;
}

/**
 * A fixed number of squares with the first `filled` drawn solid. A fractional
 * `filled` splits one square, so 8.5 of 100 reads as eight and a half.
 */
export function unitMarks(
  total: number,
  filled: number,
  options: UnitOptions,
): UnitMarks {
  const { width, columns, gap } = options;
  const cell = (width - (columns - 1) * gap) / columns;
  const pitch = cell + gap;
  let filledPath = "";
  let emptyPath = "";
  for (let index = 0; index < total; index += 1) {
    const x = (index % columns) * pitch;
    const y = Math.floor(index / columns) * pitch;
    const share = Math.min(Math.max(filled - index, 0), 1);
    if (share > 0) {
      filledPath += rectangle(x, y, cell * share, cell);
    }
    if (share < 1) {
      emptyPath += rectangle(x + cell * share, y, cell * (1 - share), cell);
    }
  }
  const rows = Math.max(1, Math.ceil(total / columns));
  return {
    width,
    height: round(rows * pitch - gap),
    filled: filledPath,
    empty: emptyPath,
  };
}
