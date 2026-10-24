import { z } from "zod";

import type { Sector } from "@/jobs/schema";

/**
 * How much of the Western New York job market Buffalo Projects sees: open
 * postings set against the openings public data implies the region has.
 *
 * Expected openings come from two BLS series. QCEW counts the jobs in each
 * industry in the eight counties; the JOLTS openings rate says what share of
 * jobs plus openings were openings, nationally. Openings = jobs x rate / (1 -
 * rate). JOLTS has no county figures and its state figures have no industry
 * detail, so the national rate stands in; New York's total rate has run
 * within a few tenths of a point of the nation's.
 *
 * A posting is not an opening: one posting can fill several seats, and some
 * openings are never posted. Coverage here is postings per expected opening,
 * a measure of how much of the market the index reaches, not a count of what
 * it misses. It is read for where the index is thin, not to the decimal.
 */

export const WNY_COUNTY_FIPS = [
  { name: "Erie", fips: "36029" },
  { name: "Niagara", fips: "36063" },
  { name: "Chautauqua", fips: "36013" },
  { name: "Cattaraugus", fips: "36009" },
  { name: "Allegany", fips: "36003" },
  { name: "Wyoming", fips: "36121" },
  { name: "Genesee", fips: "36037" },
  { name: "Orleans", fips: "36073" },
] as const;

/** QCEW rows summed for each industry: ownership codes and NAICS code. */
export const BENCHMARK_INDUSTRIES = {
  total: { ownership: ["0"], naics: "10" },
  government: { ownership: ["1", "2", "3"], naics: "10" },
  healthCare: { ownership: ["5"], naics: "62" },
  educationPrivate: { ownership: ["5"], naics: "61" },
  finance: { ownership: ["5"], naics: "52" },
  manufacturing: { ownership: ["5"], naics: "31-33" },
  retail: { ownership: ["5"], naics: "44-45" },
  accommodationFood: { ownership: ["5"], naics: "72" },
  construction: { ownership: ["5"], naics: "23" },
  professional: { ownership: ["5"], naics: "54" },
  information: { ownership: ["5"], naics: "51" },
  transportation: { ownership: ["5"], naics: "48-49" },
  utilities: { ownership: ["5"], naics: "22" },
  arts: { ownership: ["5"], naics: "71" },
  membershipOrgs: { ownership: ["5"], naics: "813" },
} as const;

export type BenchmarkIndustry = keyof typeof BENCHMARK_INDUSTRIES;

/** JOLTS openings rates, national, seasonally adjusted (FRED series IDs). */
export const JOLTS_SERIES = {
  JTSJOR: "Total nonfarm",
  JTS1000JOR: "Total private",
  JTS2300JOR: "Construction",
  JTS3000JOR: "Manufacturing",
  JTS4000JOR: "Trade, transportation, and utilities",
  JTS4400JOR: "Retail trade",
  JTS540099JOR: "Professional and business services",
  JTS6000JOR: "Private education and health services",
  JTS6200JOR: "Health care and social assistance",
  JTS7000JOR: "Leisure and hospitality",
  JTS7200JOR: "Accommodation and food services",
  JTS9000JOR: "Government",
} as const;

export type JoltsSeries = keyof typeof JOLTS_SERIES;

export const LaborBenchmarksSchema = z.object({
  retrievedAt: z.iso.datetime(),
  employment: z.object({
    source: z.string(),
    /** YYYY-Qn. */
    period: z.string(),
    counties: z.array(z.string()),
    byIndustry: z.record(z.string(), z.number().int().nonnegative()),
  }),
  openings: z.object({
    source: z.string(),
    /** YYYY-MM. */
    period: z.string(),
    ratePercent: z.record(z.string(), z.number().positive()),
  }),
});
export type LaborBenchmarks = z.infer<typeof LaborBenchmarksSchema>;

interface CoverageGroup {
  id: string;
  label: string;
  /** Posting sectors counted in the group. A source's sector is its employer's. */
  sectors: readonly Sector[];
  /** Each industry's jobs times its openings rate. */
  parts: ReadonlyArray<{ industry: BenchmarkIndustry; series: JoltsSeries }>;
  /** True when a part borrows a broader industry's rate. */
  proxyRate?: true;
}

export const COVERAGE_GROUPS: readonly CoverageGroup[] = [
  {
    id: "health",
    label: "Health care and social assistance",
    sectors: ["healthcare"],
    parts: [{ industry: "healthCare", series: "JTS6200JOR" }],
  },
  {
    id: "government-education",
    label: "Government and education",
    sectors: ["education", "public_service"],
    parts: [
      { industry: "government", series: "JTS9000JOR" },
      { industry: "educationPrivate", series: "JTS6000JOR" },
    ],
    proxyRate: true,
  },
  {
    id: "finance",
    label: "Finance and insurance",
    sectors: ["finance_insurance"],
    parts: [{ industry: "finance", series: "JTS1000JOR" }],
    proxyRate: true,
  },
  {
    id: "manufacturing",
    label: "Manufacturing",
    sectors: ["manufacturing"],
    parts: [{ industry: "manufacturing", series: "JTS3000JOR" }],
  },
  {
    id: "retail-food",
    label: "Retail, hospitality, and food",
    sectors: ["retail_hospitality_food"],
    parts: [
      { industry: "retail", series: "JTS4400JOR" },
      { industry: "accommodationFood", series: "JTS7200JOR" },
    ],
  },
  {
    id: "professional-tech",
    label: "Professional services and tech",
    sectors: ["professional_services", "technology", "media"],
    parts: [
      { industry: "professional", series: "JTS540099JOR" },
      { industry: "information", series: "JTS1000JOR" },
    ],
    proxyRate: true,
  },
  {
    id: "construction",
    label: "Construction and trades",
    sectors: ["construction_trades"],
    parts: [{ industry: "construction", series: "JTS2300JOR" }],
  },
  {
    id: "transportation-utilities",
    label: "Transportation, logistics, and utilities",
    sectors: ["logistics_transportation", "energy_utilities"],
    parts: [
      { industry: "transportation", series: "JTS4000JOR" },
      { industry: "utilities", series: "JTS4000JOR" },
    ],
    proxyRate: true,
  },
  {
    id: "arts-community",
    label: "Arts, culture, and community organizations",
    sectors: ["arts_culture", "nonprofit_community"],
    parts: [
      { industry: "arts", series: "JTS7000JOR" },
      { industry: "membershipOrgs", series: "JTS1000JOR" },
    ],
    proxyRate: true,
  },
];

export interface CoverageRow {
  id: string;
  label: string;
  postings: number;
  /** QCEW jobs in the group's industries. */
  jobs: number;
  expectedOpenings: number;
  /** Postings per expected opening; null when none are expected. */
  coverage: number | null;
  proxyRate: boolean;
}

export interface MarketCoverage {
  employmentPeriod: string;
  openingsPeriod: string;
  total: CoverageRow;
  groups: CoverageRow[];
}

/** Openings implied by `jobs` filled jobs at an openings rate in percent. */
export function impliedOpenings(jobs: number, ratePercent: number): number {
  const rate = ratePercent / 100;
  return (jobs * rate) / (1 - rate);
}

/**
 * Coverage for every group and in total. `postings` counts open WNY postings
 * by sector; postings in sectors no group maps (training programs, multi-
 * sector boards, unknown) count toward the total only.
 */
export function marketCoverage(
  benchmarks: LaborBenchmarks,
  postings: Partial<Record<Sector, number>>,
): MarketCoverage {
  const jobsIn = (industry: BenchmarkIndustry) =>
    benchmarks.employment.byIndustry[industry] ?? 0;
  const rateOf = (series: JoltsSeries) => {
    const rate = benchmarks.openings.ratePercent[series];
    if (rate === undefined) {
      throw new Error(`Labor benchmarks lack JOLTS series ${series}`);
    }
    return rate;
  };
  const row = (
    id: string,
    label: string,
    count: number,
    parts: CoverageGroup["parts"],
    proxyRate: boolean,
  ): CoverageRow => {
    const expectedOpenings = parts.reduce(
      (sum, part) =>
        sum + impliedOpenings(jobsIn(part.industry), rateOf(part.series)),
      0,
    );
    return {
      id,
      label,
      postings: count,
      jobs: parts.reduce((sum, part) => sum + jobsIn(part.industry), 0),
      expectedOpenings: Math.round(expectedOpenings),
      coverage: expectedOpenings > 0 ? count / expectedOpenings : null,
      proxyRate,
    };
  };

  const counted = (sectors: readonly Sector[]) =>
    sectors.reduce((sum, sector) => sum + (postings[sector] ?? 0), 0);
  const totalPostings = Object.values(postings).reduce(
    (sum, count) => sum + (count ?? 0),
    0,
  );
  return {
    employmentPeriod: benchmarks.employment.period,
    openingsPeriod: benchmarks.openings.period,
    total: row(
      "total",
      "All industries",
      totalPostings,
      [{ industry: "total", series: "JTSJOR" }],
      false,
    ),
    groups: COVERAGE_GROUPS.map((group) =>
      row(
        group.id,
        group.label,
        counted(group.sectors),
        group.parts,
        group.proxyRate === true,
      ),
    ),
  };
}
