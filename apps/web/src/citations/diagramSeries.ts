import type {
  OccupationBenchmark,
  OccupationBenchmarks,
} from "@/reports/occupationBenchmarks";

/**
 * The series behind a citation kit's diagrams. Every diagram is drawn from the
 * state's published record for the occupation; nothing here is estimated.
 */

/** The 2018 SOC major groups, as they read inside a sentence. */
const MAJOR_GROUPS = new Map([
  ["11", "management"],
  ["13", "business and financial"],
  ["15", "computer and mathematical"],
  ["17", "architecture and engineering"],
  ["19", "science"],
  ["21", "community and social service"],
  ["23", "legal"],
  ["25", "education and library"],
  ["27", "arts, design, media and sports"],
  ["29", "healthcare practitioner"],
  ["31", "healthcare support"],
  ["33", "protective service"],
  ["35", "food preparation and serving"],
  ["37", "building and grounds"],
  ["39", "personal care and service"],
  ["41", "sales"],
  ["43", "office and administrative"],
  ["45", "farming, fishing and forestry"],
  ["47", "construction and extraction"],
  ["49", "installation, maintenance and repair"],
  ["51", "production"],
  ["53", "transportation and material moving"],
]);

const UNIT_SIZES = [1, 5, 10, 25, 50, 100, 250, 500, 1000, 2500] as const;
/** As many squares as still read as a count. */
const MOST_SQUARES = 240;

export interface JobUnits {
  /** Jobs one square stands for. */
  readonly unit: number;
  /** Squares for the jobs present in both years. */
  readonly steady: number;
  /** Squares for the jobs the state projects to add or lose. */
  readonly change: number;
  readonly direction: "grow" | "fall" | "steady";
}

function unitFor(jobs: number): number {
  return (
    UNIT_SIZES.find((size) => jobs / size <= MOST_SQUARES) ??
    UNIT_SIZES[UNIT_SIZES.length - 1]!
  );
}

/** Squares for the state's projection, or for today's jobs without one. */
export function jobUnits(
  benchmark: Pick<OccupationBenchmark, "employment" | "projection">,
): JobUnits | null {
  const { projection, employment } = benchmark;
  if (!projection) {
    if (employment === null) {
      return null;
    }
    const unit = unitFor(employment);
    return {
      unit,
      steady: Math.max(1, Math.round(employment / unit)),
      change: 0,
      direction: "steady",
    };
  }
  const unit = unitFor(Math.max(projection.base, projection.projected));
  const base = Math.max(1, Math.round(projection.base / unit));
  const projected = Math.max(1, Math.round(projection.projected / unit));
  return {
    unit,
    steady: Math.min(base, projected),
    change: Math.abs(projected - base),
    direction: projected > base ? "grow" : projected < base ? "fall" : "steady",
  };
}

export interface WageStroke {
  readonly socCode: string;
  readonly title: string;
  readonly entry: number;
  readonly experienced: number;
}

export interface WageLadder {
  /** The occupation group, as it reads inside a sentence. */
  readonly group: string;
  /** Lowest median wage first. */
  readonly strokes: readonly WageStroke[];
  /** The dollar range the strokes are drawn on. */
  readonly low: number;
  readonly high: number;
}

const STEP = 10_000;

/**
 * Entry to experienced wage for every occupation the state reports in the
 * same group; null when this occupation has no wage range to place.
 */
export function wageLadder(
  occupations: OccupationBenchmarks["occupations"],
  socCode: string,
): WageLadder | null {
  const major = socCode.slice(0, 2);
  const group = MAJOR_GROUPS.get(major);
  const ranked = Object.entries(occupations)
    .filter(([code]) => code.startsWith(`${major}-`))
    .flatMap(([code, { title, entryWage, experiencedWage, medianWage }]) =>
      entryWage !== null && experiencedWage !== null && medianWage !== null
        ? [
            {
              median: medianWage,
              stroke: {
                socCode: code,
                title,
                entry: entryWage,
                experienced: experiencedWage,
              },
            },
          ]
        : [],
    )
    .sort((left, right) => left.median - right.median);
  const strokes = ranked.map((entry) => entry.stroke);
  if (
    !group ||
    strokes.length < 3 ||
    !strokes.some((stroke) => stroke.socCode === socCode)
  ) {
    return null;
  }
  return {
    group,
    strokes,
    low:
      Math.floor(Math.min(...strokes.map((stroke) => stroke.entry)) / STEP) *
      STEP,
    high:
      Math.ceil(
        Math.max(...strokes.map((stroke) => stroke.experienced)) / STEP,
      ) * STEP,
  };
}

/** The state's outlook in a few words, or today's count without one. */
export function outlookHeadline(
  benchmark: Pick<OccupationBenchmark, "employment" | "projection">,
  projectedYear: number,
): string | null {
  const { projection, employment } = benchmark;
  if (!projection) {
    return employment === null
      ? null
      : `${employment.toLocaleString("en-US")} jobs`;
  }
  const rounded = Math.round(Math.abs(projection.changePercent));
  if (rounded === 0) {
    return `Holding steady through ${projectedYear}`;
  }
  return `${projection.changePercent > 0 ? "Up" : "Down"} ${rounded}% by ${projectedYear}`;
}

/** "$130k", for the ends of a wage scale. */
export function thousands(value: number): string {
  return `$${Math.round(value / 1000).toLocaleString("en-US")}k`;
}
