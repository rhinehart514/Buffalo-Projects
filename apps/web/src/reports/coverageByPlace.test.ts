import { describe, expect, it } from "vitest";

import { coverageByPlace } from "./coverageByPlace";
import { coverageCsv } from "./coverageCsv";
import type { IndustryEmployment } from "./industryEmployment";
import {
  JOLTS_SERIES,
  WNY_COUNTY_FIPS,
  type LaborBenchmarks,
} from "./marketCoverage";

const benchmarks: LaborBenchmarks = {
  retrievedAt: "2026-10-22T00:00:00.000Z",
  employment: {
    source: "QCEW",
    period: "2026-Q1",
    counties: ["Erie"],
    byIndustry: {},
  },
  openings: {
    source: "JOLTS",
    period: "2026-08",
    ratePercent: Object.fromEntries(
      Object.keys(JOLTS_SERIES).map((series) => [series, 4]),
    ),
  },
};
const total = (employment: number) => ({
  establishments: 10,
  employment,
  avgWeeklyWage: 1000,
});
const employment: IndustryEmployment = {
  retrievedAt: "2026-10-22T00:00:00.000Z",
  period: "2026-Q1",
  referenceMonth: "2026-03",
  titles: {},
  counties: WNY_COUNTY_FIPS.map(({ name, fips }) => ({
    name,
    fips,
    total: total(9600),
    private: total(8000),
    government: { establishments: 1, employment: 960 },
    industries: [
      ["31-33", 5, 960, 1000, 0],
      ["62", 5, null, null, null],
    ],
  })),
};

describe("coverage by county and industry", () => {
  const places = coverageByPlace(employment, benchmarks, [
    { county: "Erie", sector: "manufacturing" },
    { county: "Erie", sector: "healthcare" },
    { county: "Niagara", sector: "unknown" },
    { county: null, sector: "manufacturing" },
  ]);
  const erie = places.counties[0]!;
  const industry = (id: string) => erie.industries.find((row) => row.id === id);

  it("sets each county's postings against its own jobs", () => {
    // 9,600 jobs at 4%: 9,600 x 0.04 / 0.96 = 400 openings.
    expect(erie).toMatchObject({
      county: "Erie",
      postings: 2,
      expectedOpenings: 400,
      coverage: 0.005,
    });
    expect(industry("manufacturing")).toMatchObject({
      postings: 1,
      expectedOpenings: 40,
      coverage: 0.025,
    });
    expect(places.counties[1]).toMatchObject({
      county: "Niagara",
      postings: 1,
    });
  });

  it("guesses nothing the bureau withholds", () => {
    expect(industry("health")).toMatchObject({
      postings: 1,
      expectedOpenings: null,
      coverage: null,
    });
  });

  it("counts a posting that names no town in no county", () => {
    expect(places.countyNotStated).toBe(1);
  });

  it("writes one row a county and one for each industry in it", () => {
    const [heading, first] = coverageCsv(places)
      .replaceAll('"', "")
      .split(/\r?\n/u);
    expect(heading).toBe(
      "county,industry,open_jobs_listed,openings_expected,listed_per_expected",
    );
    expect(first).toBe("Erie,All industries,2,400,0.005");
  });
});
