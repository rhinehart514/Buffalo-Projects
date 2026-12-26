import { describe, expect, it } from "vitest";

import type { LaborBenchmarks } from "./marketCoverage";
import { regionalCoverage, type CoveragePosting } from "./regionalCoverage";

import type { EmployerFilings } from "@/organizations/employerFilings";

const filing = (name: string, activeParticipants: number) => ({
  name,
  city: "Buffalo",
  zip: "14202",
  businessCode: null,
  activeParticipants,
});

const filings: EmployerFilings = {
  source:
    "https://www.dol.gov/agencies/ebsa/about-ebsa/our-activities/public-disclosure/foia/form-5500-datasets",
  planYear: 2024,
  retrievedAt: "2026-11-13T00:00:00.000Z",
  minimumParticipants: 50,
  filings: [
    filing("MOOG, INC.", 7635),
    filing("MANUFACTURERS AND TRADERS TRUST CO.", 22296),
    filing("EXAMPLE FOUNDRY LLC", 300),
    filing("SMALL SHOP INC", 60),
  ],
};

const benchmarks: LaborBenchmarks = {
  retrievedAt: "2026-10-22T00:00:00.000Z",
  employment: {
    source: "BLS Quarterly Census of Employment and Wages",
    period: "2026-Q1",
    counties: ["Erie"],
    byIndustry: { total: 9600, manufacturing: 960 },
  },
  openings: {
    source: "BLS Job Openings and Labor Turnover Survey, via FRED",
    period: "2026-08",
    ratePercent: {
      JTSJOR: 4,
      JTS1000JOR: 4,
      JTS2300JOR: 4,
      JTS3000JOR: 4,
      JTS4000JOR: 4,
      JTS4400JOR: 4,
      JTS540099JOR: 4,
      JTS6000JOR: 4,
      JTS6200JOR: 4,
      JTS7000JOR: 4,
      JTS7200JOR: 4,
      JTS9000JOR: 4,
    },
  },
};

const posting = (
  employer: string | null,
  sourceOrganization: string | null,
): CoveragePosting => ({
  employer,
  sourceOrganization,
  sector: "manufacturing",
});

describe("regional coverage", () => {
  const coverage = regionalCoverage({
    asOf: "2026-11-17T12:00:00.000Z",
    postings: [
      posting("Moog Inc.", "Moog"),
      posting("Moog", "Moog"),
      posting(null, "M&T Bank"),
      // Named employer on a portfolio board: never falls back to the board.
      posting("Some Startup", "Moog"),
      posting("Small Shop", "Regional Board"),
    ],
    filings,
    readNames: ["Moog", "M&T Bank"],
    benchmarks,
    places: {
      counties: [
        {
          county: "Erie",
          postings: 5,
          expectedOpenings: 400,
          coverage: 0.013,
          industries: [],
        },
      ],
      countyNotStated: 0,
    },
  });

  it("states read filed employers against all filed employers", () => {
    expect(coverage.employers).toMatchObject({
      planYear: 2024,
      minimumParticipants: 50,
      filed: 4,
      read: 2,
      readWithOpenPostings: 2,
    });
    expect(coverage.employers.bands.map((band) => band.read)).toEqual([
      2, 0, 0,
    ]);
  });

  it("counts postings at filed employers by the posting's own employer first", () => {
    // Moog x2, M&T through its source, Small Shop (filed, unread).
    expect(coverage.postings).toEqual({ wny: 5, atFiledEmployers: 4 });
  });

  it("sets postings against the openings BLS data implies", () => {
    // 9,600 jobs at 4%: 9,600 x 0.04 / 0.96 = 400 openings.
    expect(coverage.market.expectedOpenings).toBe(400);
    expect(coverage.market.postingsPerExpectedOpening).toBe(0.013);
    expect(coverage.summary).toContain(
      "We read 2 of the 4 Western New York employers that filed a 2024 Form 5500 for a plan with 50+ active participants.",
    );
    expect(coverage.summary).toContain(
      "a measure of reach, not a share of hires",
    );
  });

  it("states coverage by county and by industry", () => {
    expect(coverage.counties).toEqual([
      { county: "Erie", postings: 5, expectedOpenings: 400, coverage: 0.013 },
    ]);
    expect(
      coverage.industries.find(({ id }) => id === "manufacturing"),
    ).toMatchObject({ postings: 5, expectedOpenings: 40, coverage: 0.125 });
  });

  it("names its sources and never uses participant counts as headcount", () => {
    expect(coverage.sources.map((source) => source.period)).toEqual([
      "Plan year 2024",
      "2026-Q1",
      "2026-08",
    ]);
    expect(coverage.limits.join(" ")).toContain("not local headcount");
    expect(JSON.stringify(coverage)).not.toContain("7635");
  });
});
