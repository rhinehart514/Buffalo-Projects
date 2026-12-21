import { describe, expect, it } from "vitest";

import {
  areaTotals,
  industryFigures,
  isUnderNaics,
  naicsDigits,
  type IndustryEmployment,
} from "./industryEmployment";

const total = { establishments: 10, employment: 100, avgWeeklyWage: 900 };

const data: IndustryEmployment = {
  retrievedAt: "2026-12-21T00:00:00.000Z",
  period: "2026-Q2",
  referenceMonth: "2026-06",
  titles: { "31-33": "Manufacturing", "3345": "Instruments", "62": "Health" },
  counties: [
    {
      name: "Erie",
      fips: "36029",
      total,
      private: { establishments: 8, employment: 80, avgWeeklyWage: 950 },
      government: { establishments: 2, employment: 20 },
      industries: [
        ["31-33", 4, 40, 1200, -3],
        ["3345", 1, null, null, null],
        ["62", 3, 30, 800, 5],
      ],
    },
    {
      name: "Niagara",
      fips: "36063",
      total,
      private: { establishments: 8, employment: 80, avgWeeklyWage: 950 },
      government: { establishments: 2, employment: 20 },
      industries: [
        ["31-33", 2, null, null, null],
        ["3345", 1, null, null, null],
        ["62", 2, 25, 700, 1],
      ],
    },
  ],
};

describe("industry employment", () => {
  it("reads a sector range as two digits and finds industries inside it", () => {
    expect(naicsDigits("31-33")).toBe(2);
    expect(naicsDigits("3345")).toBe(4);
    expect(isUnderNaics("3345", "31-33")).toBe(true);
    expect(isUnderNaics("3345", "33")).toBe(true);
    expect(isUnderNaics("62", "31-33")).toBe(false);
    expect(isUnderNaics("31-33", "33")).toBe(false);
  });

  it("gives one county its own wage and leaves a withheld figure null", () => {
    const erie = industryFigures(data, "Erie");
    expect(erie.map((row) => row.naics)).toEqual(["31-33", "62", "3345"]);
    expect(erie[0]).toMatchObject({
      employment: 40,
      avgWeeklyWage: 1200,
      employmentIsFloor: false,
      employmentChangeFromYearAgo: -3,
    });
    expect(erie[2]).toMatchObject({
      employment: null,
      avgWeeklyWage: null,
      withheldIn: ["Erie"],
      employmentChangeFromYearAgo: null,
    });
  });

  it("sums only disclosed counties, names the ones left out and carries no wage", () => {
    const region = industryFigures(data);
    const byCode = Object.fromEntries(region.map((row) => [row.naics, row]));
    expect(byCode["62"]).toMatchObject({
      establishments: 5,
      employment: 55,
      employmentIsFloor: false,
      withheldIn: [],
      avgWeeklyWage: null,
      employmentChangeFromYearAgo: 6,
    });
    expect(byCode["31-33"]).toMatchObject({
      establishments: 6,
      employment: 40,
      employmentIsFloor: true,
      withheldIn: ["Niagara"],
      employmentChangeFromYearAgo: null,
    });
    expect(byCode["3345"]).toMatchObject({
      employment: null,
      employmentIsFloor: false,
      withheldIn: ["Erie", "Niagara"],
    });
  });

  it("totals the area and gives a weekly wage for one county only", () => {
    expect(areaTotals(data)).toEqual({
      establishments: 20,
      employment: 200,
      privateEmployment: 160,
      governmentEmployment: 40,
      avgWeeklyWage: null,
    });
    expect(areaTotals(data, "Erie").avgWeeklyWage).toBe(900);
  });
});
