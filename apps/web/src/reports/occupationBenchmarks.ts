import { z } from "zod";

/**
 * What New York State publishes about each occupation in its Western New York
 * labor market region: employment and wages from the Occupational Employment
 * and Wage Statistics survey, and the ten-year outlook from the long-term
 * occupational projections. Both are public data on data.ny.gov and need no
 * key. `pnpm jobs:occupations` writes src/data/occupation-benchmarks.json.
 *
 * The state's region is five counties. Buffalo Projects reads postings across
 * eight (`WNY_COUNTY_FIPS`), so a state figure and a posting count never
 * describe the same area and are never divided by one another.
 */
export const STATE_REGION_COUNTIES = [
  "Allegany",
  "Cattaraugus",
  "Chautauqua",
  "Erie",
  "Niagara",
] as const;

export const OCCUPATION_WAGES_DATASET = {
  id: "gkgz-nw24",
  area: "Western New York",
  url: "https://data.ny.gov/d/gkgz-nw24",
} as const;

export const OCCUPATION_PROJECTIONS_DATASET = {
  id: "pqm4-9qqb",
  area: "Western Region",
  url: "https://data.ny.gov/d/pqm4-9qqb",
} as const;

/** A 2018 SOC detailed occupation, e.g. "15-1252". */
export const SOC_CODE = /^\d{2}-\d{4}$/u;

const count = z.number().int().nonnegative();
const dollars = z.number().positive();

const OccupationProjectionSchema = z.object({
  /** Jobs in the base and projected years. */
  base: count,
  projected: count,
  changePercent: z.number(),
  /** Openings a year from growth and from people leaving the occupation. */
  annualOpenings: count,
});

const OccupationBenchmarkSchema = z.object({
  title: z.string().min(1),
  /** Null where the state withholds the estimate. */
  employment: count.nullable(),
  /** Annual wages in dollars. */
  medianWage: dollars.nullable(),
  /** The state's entry wage: the mean of the lowest third of wages. */
  entryWage: dollars.nullable(),
  /** The state's experienced wage: the mean of the upper two thirds. */
  experiencedWage: dollars.nullable(),
  /** Null where the projections leave the occupation out. */
  projection: OccupationProjectionSchema.nullable(),
});
export type OccupationBenchmark = z.infer<typeof OccupationBenchmarkSchema>;

export const OccupationBenchmarksSchema = z.object({
  retrievedAt: z.iso.datetime(),
  wages: z.object({
    source: z.string().min(1),
    /** The state's own label for what the estimates cover. */
    period: z.string().min(1),
    /** When the state last changed the dataset. */
    updatedAt: z.iso.datetime(),
  }),
  projections: z.object({
    source: z.string().min(1),
    baseYear: z.number().int(),
    projectedYear: z.number().int(),
    updatedAt: z.iso.datetime(),
  }),
  occupations: z.record(z.string().regex(SOC_CODE), OccupationBenchmarkSchema),
});
export type OccupationBenchmarks = z.infer<typeof OccupationBenchmarksSchema>;
