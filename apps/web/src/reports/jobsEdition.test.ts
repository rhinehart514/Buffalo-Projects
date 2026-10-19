import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { AUGUST_2026_JOBS_EDITION } from "./editions";
import type { JobHistory } from "@/changes/jobHistory";

import {
  buildJobsEdition,
  correctEditionSnapshot,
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

  it("leaves US-remote openings at WNY companies out of WNY counts", () => {
    const snapshot: EditionSnapshot = {
      generatedAt: "2026-10-19T12:00:00Z",
      jobs: [
        job(),
        job({
          sourceId: "43north-jobs-43north-org-jobs",
          employer: "Motive",
          workMode: "remote",
          location: {
            original: "United States - Remote",
            display: "United States - Remote",
            city: null,
            region: null,
            country: "US",
          },
        }),
      ],
    };

    expect(buildJobsEdition(snapshot, identity).openings).toBe(1);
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

describe("edition corrections", () => {
  const compensation = (min: number, max: number) => ({
    original: null,
    currency: "USD",
    min,
    max,
    period: "year",
  });
  const board = (id: string, min: number, max: number) =>
    job({
      id,
      sourceId: "43north-jobs-43north-org-jobs",
      employer: "Example Portfolio Co",
      compensation: compensation(min, max),
    });

  it("leaves out employers that asked to be removed, in figures and CSV", () => {
    const snapshot: EditionSnapshot = {
      generatedAt: "2026-08-12T12:00:00Z",
      jobs: [
        job(),
        job({ employer: "Floe" }),
        job({ employer: "Moog", canonicalEmployer: "floe" }),
      ],
    };
    expect(buildJobsEdition(snapshot, identity).openings).toBe(1);
    expect(jobsEditionCsv(snapshot)).not.toMatch(/floe/iu);
  });

  it("keeps 43North pay only where the fixed collector read the same range", () => {
    const snapshot: EditionSnapshot = {
      generatedAt: "2026-08-12T12:00:00Z",
      jobs: [
        board("confirmed", 90_000, 130_000),
        board("estimate", 90_000, 220_000),
        job({
          id: "employer-site",
          compensation: compensation(50_000, 60_000),
        }),
      ],
    };
    const record = {
      sourceId: "43north-jobs-43north-org-jobs",
      employer: "Example Portfolio Co",
      canonicalEmployer: "example portfolio co",
      title: "Machinist",
      regional: true,
      sector: "technology",
      workMode: "onsite",
      seniority: null,
      degree: null,
      occupation: null,
      intervals: [{ listedAt: "2026-08-10T00:00:00.000Z", removedAt: null }],
    };
    const verified: JobHistory = {
      updatedAt: "2026-10-14T15:30:53.908Z",
      snapshots: ["2026-10-14T15:30:53.908Z"],
      jobs: {
        confirmed: {
          ...record,
          pay: { min: 90_000, max: 130_000, period: "year", currency: "USD" },
        },
        estimate: { ...record, pay: null },
      },
    };
    const pays = (corrected: EditionSnapshot) =>
      corrected.jobs.map((entry) => entry.compensation?.max ?? null);
    expect(pays(correctEditionSnapshot(snapshot, verified))).toEqual([
      130_000,
      null,
      60_000,
    ]);
    expect(pays(correctEditionSnapshot(snapshot, null))).toEqual([
      null,
      null,
      60_000,
    ]);
    expect(
      pays(
        correctEditionSnapshot(
          { ...snapshot, generatedAt: "2026-10-20T12:00:00Z" },
          null,
        ),
      ),
    ).toEqual([130_000, 220_000, 60_000]);
  });
});
