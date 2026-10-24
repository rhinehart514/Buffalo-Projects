import { describe, expect, it } from "vitest";

import {
  BENCHMARK_INDUSTRIES,
  COVERAGE_GROUPS,
  impliedOpenings,
  JOLTS_SERIES,
  marketCoverage,
  type LaborBenchmarks,
} from "./marketCoverage";

import committed from "@/data/labor-benchmarks.json";

const benchmarks: LaborBenchmarks = {
  retrievedAt: "2026-10-22T00:00:00.000Z",
  employment: {
    source: "QCEW",
    period: "2026-Q1",
    counties: ["Erie"],
    byIndustry: Object.fromEntries(
      Object.keys(BENCHMARK_INDUSTRIES).map((industry) => [industry, 1_000]),
    ),
  },
  openings: {
    source: "JOLTS",
    period: "2026-08",
    ratePercent: Object.fromEntries(
      Object.keys(JOLTS_SERIES).map((series) => [series, 5]),
    ),
  },
};

describe("impliedOpenings", () => {
  it("reads the rate as openings over jobs plus openings", () => {
    // 50 openings and 950 jobs: 50 / (950 + 50) = 5%.
    expect(impliedOpenings(950, 5)).toBeCloseTo(50);
  });
});

describe("marketCoverage", () => {
  it("sets each group's postings against its industries' openings", () => {
    const coverage = marketCoverage(benchmarks, {
      healthcare: 26,
      education: 10,
      public_service: 16,
      unknown: 4,
    });
    expect(coverage.total).toMatchObject({
      postings: 56,
      jobs: 1_000,
      expectedOpenings: 53,
    });
    expect(
      coverage.groups.find((group) => group.id === "health"),
    ).toMatchObject({ postings: 26, expectedOpenings: 53, proxyRate: false });
    const government = coverage.groups.find(
      (group) => group.id === "government-education",
    );
    expect(government).toMatchObject({
      postings: 26,
      jobs: 2_000,
      expectedOpenings: 105,
      proxyRate: true,
    });
    expect(government!.coverage).toBeCloseTo(26 / impliedOpenings(2_000, 5));
  });

  it("fails loudly when a series the groups need is missing", () => {
    const { JTSJOR: _dropped, ...rates } = benchmarks.openings.ratePercent;
    expect(() =>
      marketCoverage(
        {
          ...benchmarks,
          openings: { ...benchmarks.openings, ratePercent: rates },
        },
        {},
      ),
    ).toThrow("JTSJOR");
  });

  it("maps no posting sector to two groups", () => {
    const sectors = COVERAGE_GROUPS.flatMap((group) => group.sectors);
    expect(new Set(sectors).size).toBe(sectors.length);
  });

  it("has every industry and series the groups need in the committed data", () => {
    expect(() =>
      marketCoverage(committed as LaborBenchmarks, {}),
    ).not.toThrow();
    for (const group of COVERAGE_GROUPS) {
      for (const part of group.parts) {
        expect(committed.employment.byIndustry).toHaveProperty(part.industry);
      }
    }
  });
});
