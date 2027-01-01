import { describe, expect, it } from "vitest";

import {
  citationKitText,
  composeCitationKit,
  type OccupationPostings,
} from "./kit";

import type { OccupationBenchmark } from "@/reports/occupationBenchmarks";

const published = {
  retrievedAt: "2026-11-09T15:00:00.000Z",
  wages: {
    source:
      "New York State Department of Labor, Occupational Employment and Wage Statistics",
    period: "1Qtr 2025 – 1Qtr 2026",
    updatedAt: "2026-07-07T00:00:00.000Z",
  },
  projections: {
    source:
      "New York State Department of Labor, Long-Term Occupational Projections",
    baseYear: 2022,
    projectedYear: 2032,
    updatedAt: "2026-08-13T00:00:00.000Z",
  },
};

const nurses: OccupationBenchmark = {
  title: "Registered Nurses",
  employment: 15330,
  medianWage: 100040,
  entryWage: 78000,
  experiencedWage: 110500,
  projection: {
    base: 15350,
    projected: 18730,
    changePercent: 22.02,
    annualOpenings: 1258,
  },
};

const postings: OccupationPostings = {
  asOf: "2026-11-09T11:00:00.000Z",
  openings: 212,
  employers: 9,
  postingsWithPay: 190,
  pay: [
    {
      period: "hour",
      postings: 150,
      employers: 7,
      low: 30,
      high: 62,
      medianLow: 38,
      medianHigh: 52,
    },
    {
      period: "year",
      postings: 40,
      employers: 4,
      low: 70000,
      high: 130000,
      medianLow: 82000,
      medianHigh: 104000,
    },
  ],
  daysListed: { days: 24, postings: 310, since: "2026-08-10" },
};

const none: OccupationPostings = {
  asOf: "2026-11-09T11:00:00.000Z",
  openings: 0,
  employers: 0,
  postingsWithPay: 0,
  pay: [],
  daysListed: null,
};

describe("composeCitationKit", () => {
  it("writes state figures and posting figures side by side, each with its source", () => {
    const kit = composeCitationKit({
      socCode: "29-1141",
      benchmark: nurses,
      published,
      postings,
    });
    expect(kit.paragraph).toBe(
      "The New York State Department of Labor counts about 15,330 jobs for registered nurses in its Western New York region, at a median wage of $100,040 a year. " +
        "Entry-level wages average $78,000. " +
        "The state projects employment to grow 22% between 2022 and 2032, with about 1,258 openings a year. " +
        "On November 9, 2026, Buffalo Projects read 212 open postings coded to this occupation, from 9 employers, in its Buffalo and Western New York jobs index. " +
        "Of those, 190 state the pay, typically $38.00 to $52.00 an hour. " +
        "Since August 10, 2026, postings coded to it have stayed up a median of 24 days.",
    );
    expect(kit.path).toBe("/data/jobs/cite?occupation=29-1141");
    expect(kit.openings).toBe(212);
    expect(kit.sources.map((source) => source.id)).toEqual([
      "state-wages",
      "state-projections",
      "buffalo-projects",
    ]);
    expect(
      kit.figures.filter((figure) => figure.source === "buffalo-projects"),
    ).toEqual([
      { label: "Open postings read", value: "212", source: "buffalo-projects" },
      { label: "Employers posting", value: "9", source: "buffalo-projects" },
      {
        label: "Postings that state pay",
        value: "190",
        source: "buffalo-projects",
      },
      {
        label: "Typical posted pay, an hour",
        value: "$38.00 to $52.00",
        source: "buffalo-projects",
      },
      {
        label: "Median days listed",
        value: "24 (310 closed postings)",
        source: "buffalo-projects",
      },
    ]);
  });

  it("says nothing about postings when none were read, and cites only what it used", () => {
    const kit = composeCitationKit({
      socCode: "29-1141",
      benchmark: { ...nurses, projection: null },
      published,
      postings: none,
    });
    expect(kit.paragraph).not.toContain("Buffalo Projects");
    expect(kit.paragraph).not.toContain("projects employment");
    expect(kit.figures.map((figure) => figure.source)).not.toContain(
      "buffalo-projects",
    );
    expect(kit.sources.map((source) => source.id)).toEqual(["state-wages"]);
  });

  it("leaves out a typical pay range the postings are too few to support", () => {
    const kit = composeCitationKit({
      socCode: "29-1141",
      benchmark: nurses,
      published,
      postings: {
        ...postings,
        openings: 3,
        employers: 1,
        postingsWithPay: 1,
        pay: [
          {
            period: "year",
            postings: 1,
            employers: 1,
            low: 90000,
            high: 95000,
            medianLow: null,
            medianHigh: null,
          },
        ],
        daysListed: null,
      },
    });
    expect(kit.paragraph).toContain(
      "read 3 open postings coded to this occupation, from 1 employer, in",
    );
    expect(kit.paragraph).toContain("Of those, 1 states the pay.");
    expect(kit.paragraph).not.toContain("typically");
  });

  it("never states a job count the state withheld, or a decline as growth", () => {
    const kit = composeCitationKit({
      socCode: "51-2090",
      benchmark: {
        title: "Miscellaneous Assemblers and Fabricators",
        employment: null,
        medianWage: 41000,
        entryWage: 33000,
        experiencedWage: 47000,
        projection: {
          base: 4000,
          projected: 3600,
          changePercent: -10,
          annualOpenings: 380,
        },
      },
      published,
      postings: none,
    });
    expect(kit.paragraph).toBe(
      "The New York State Department of Labor puts the median wage for miscellaneous assemblers and fabricators in its Western New York region at $41,000 a year. " +
        "Entry-level wages average $33,000. " +
        "The state projects employment to fall 10% between 2022 and 2032, with about 380 openings a year.",
    );
    expect(kit.figures.map((figure) => figure.label)).not.toContain("Jobs");
  });

  it("joins the paragraph and its references into one block to paste", () => {
    const kit = composeCitationKit({
      socCode: "29-1141",
      benchmark: nurses,
      published,
      postings,
    });
    expect(citationKitText(kit).split("\n")).toEqual([
      kit.paragraph,
      "",
      "Sources:",
      "New York State Department of Labor, Occupational Employment and Wage Statistics, Western New York, 1Qtr 2025 – 1Qtr 2026. https://data.ny.gov/d/gkgz-nw24 (retrieved November 9, 2026).",
      "New York State Department of Labor, Long-Term Occupational Projections, Western Region, 2022–2032. https://data.ny.gov/d/pqm4-9qqb (retrieved November 9, 2026).",
      "Buffalo Projects, Buffalo Jobs Data: Registered Nurses (SOC 29-1141), postings read November 9, 2026. https://buffaloprojects.com/data/jobs/cite?occupation=29-1141. CC BY 4.0.",
    ]);
  });
});
