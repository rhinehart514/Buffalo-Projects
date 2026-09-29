import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { AUGUST_2026_JOBS_EDITION } from "./editions";
import {
  buildJobsEdition,
  type EditionSnapshot,
  JOBS_EDITION_CSV_HEADINGS,
  jobsEditionCsv,
  listingAgeDays,
} from "./jobsEdition";

type Job = EditionSnapshot["jobs"][number];

function job(overrides: Partial<Job> = {}): Job {
  return {
    sourceId: "moog-careers",
    title: "Machinist",
    employer: "Moog",
    url: "https://example.com/job",
    applicationUrl: "https://example.com/apply",
    source: { organization: "Moog", sourceUrl: "https://example.com" },
    location: {
      original: "East Aurora, NY",
      display: "East Aurora, NY",
      city: "East Aurora",
      region: "NY",
    },
    compensation: null,
    sector: "manufacturing",
    sourceTier: "canonical-employer",
    workMode: "onsite",
    employmentType: "full_time",
    freshness: "current",
    postedAt: "2026-08-10T00:00:00Z",
    deadline: null,
    checkedAt: "2026-08-12T12:00:00Z",
    evidenceBasis: "checked-at-source",
    ...overrides,
  };
}

const identity = {
  edition: "2026-08",
  slug: "buffalo-jobs-august-2026",
  monthLabel: "August 2026",
  publishedOn: "2026-08-14",
  rebuiltOn: "2026-09-29",
  sourceCommit: "abc123",
};

describe("buildJobsEdition", () => {
  it("admits only current, attributable, applicable, regional openings", () => {
    const snapshot: EditionSnapshot = {
      generatedAt: "2026-08-12T12:00:00Z",
      jobs: [
        job(),
        job({ freshness: "expired" }),
        job({ title: " " }),
        job({
          applicationUrl: null,
          url: null,
          source: { organization: "Moog", sourceUrl: null },
        }),
        job({
          sourceId: "43north-jobs-board",
          location: {
            original: "Remote",
            display: "Remote",
            city: null,
            region: null,
          },
        }),
        job({
          sourceId: "43north-jobs-board",
          employer: "ACV Auctions",
          location: {
            original: "Buffalo, NY",
            display: "Buffalo, NY",
            city: "Buffalo",
            region: "NY",
          },
        }),
      ],
    };

    const edition = buildJobsEdition(snapshot, identity);

    expect(edition.openings).toBe(2);
    expect(edition.employerCount).toBe(2);
    expect(edition.sourceCount).toBe(2);
    expect(jobsEditionCsv(snapshot).trim().split("\n")).toHaveLength(3);
  });

  it("summarizes evidence, listing age, and published pay per period", () => {
    const snapshot: EditionSnapshot = {
      generatedAt: "2026-08-12T12:00:00Z",
      jobs: [
        job({
          checkedAt: "2026-08-10T12:00:00Z",
          evidenceBasis: "retained-after-failure",
          compensation: {
            original: null,
            currency: "USD",
            min: 60000,
            max: 80000,
            period: "year",
          },
        }),
        job({
          postedAt: "Posted 30+ Days Ago",
          compensation: {
            original: null,
            currency: "USD",
            min: 100000,
            max: null,
            period: "year",
          },
        }),
        job({
          postedAt: null,
          compensation: {
            original: null,
            currency: "USD",
            min: 20,
            max: 24,
            period: "hour",
          },
        }),
      ],
    };

    const edition = buildJobsEdition(snapshot, identity);

    expect(edition.checkedFrom).toBe("2026-08-10");
    expect(edition.checkedThrough).toBe("2026-08-12");
    expect(edition.carriedForward).toBe(1);
    expect(edition.listingAge).toEqual({
      withinWeek: 1,
      withinMonth: 0,
      overMonth: 1,
      unknown: 1,
    });
    expect(edition.pay).toEqual({
      listed: 3,
      salaried: { count: 2, medianLow: 80000, medianHigh: 90000 },
      hourly: { count: 1, medianLow: 20, medianHigh: 24 },
    });
  });
});

describe("listingAgeDays", () => {
  it.each([
    ["Posted Today", 0],
    ["Posted Yesterday", 1],
    ["Posted 9 Days Ago", 9],
    ["Posted 30+ Days Ago", 31],
    ["2026-08-01T00:00:00Z", 11],
    ["not a date", null],
  ])("reads %s", (postedAt, days) => {
    expect(listingAgeDays(job({ postedAt }))).toBe(days);
  });
});

describe("August 2026 edition", () => {
  it("matches its frozen CSV row for row", () => {
    const csv = readFileSync(
      join(process.cwd(), "public", "reports", "buffalo-jobs-august-2026.csv"),
      "utf8",
    );
    const [headings, ...rows] = csv.trim().split("\n");

    expect(headings).toBe(
      JOBS_EDITION_CSV_HEADINGS.map((heading) => `"${heading}"`).join(","),
    );
    expect(rows).toHaveLength(AUGUST_2026_JOBS_EDITION.openings);
    expect(AUGUST_2026_JOBS_EDITION.snapshotGeneratedAt).toBe(
      "2026-08-12T12:01:58.186Z",
    );
  });
});
