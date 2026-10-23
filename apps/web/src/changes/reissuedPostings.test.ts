import { describe, expect, it } from "vitest";

import type { JobHistory, JobHistoryRecord } from "./jobHistory";
import { mergeReissuedPostings } from "./reissuedPostings";

const START = "2026-09-01T15:00:00.000Z";
const DAY_MS = 86_400_000;
const day = (offset: number) =>
  new Date(Date.parse(START) + offset * DAY_MS).toISOString();

function record(
  spans: Array<[listedAt: string, removedAt: string | null]>,
  overrides: Partial<JobHistoryRecord> = {},
): JobHistoryRecord {
  return {
    sourceId: "ub",
    employer: "University at Buffalo",
    canonicalEmployer: "university at buffalo",
    title: "Cleaner",
    regional: true,
    sector: "education",
    workMode: "onsite",
    seniority: null,
    degree: null,
    occupation: null,
    pay: null,
    intervals: spans.map(([listedAt, removedAt]) => ({ listedAt, removedAt })),
    ...overrides,
  };
}

function history(jobs: Record<string, JobHistoryRecord>): JobHistory {
  return {
    updatedAt: day(30),
    snapshots: Array.from({ length: 31 }, (_, offset) => day(offset)),
    jobs,
  };
}

describe("mergeReissuedPostings", () => {
  it("carries a posting's spans to the ID it was re-issued under", () => {
    const merged = mergeReissuedPostings(
      history({
        "ub:1": record([[day(0), day(10)]]),
        "ub:2": record([[day(10), null]]),
      }),
    );
    expect(merged.jobs).toEqual({
      "ub:2": record([[day(0), null]]),
    });
  });

  it("follows a posting re-issued twice back to its first listing", () => {
    const merged = mergeReissuedPostings(
      history({
        "ub:3": record([[day(20), null]]),
        "ub:2": record([[day(10), day(20)]]),
        "ub:1": record([
          [day(0), day(4)],
          [day(6), day(10)],
        ]),
      }),
    );
    expect(merged.jobs).toEqual({
      "ub:3": record([
        [day(0), day(4)],
        [day(6), null],
      ]),
    });
  });

  it("pairs same-title postings one to one and keeps the extra as new", () => {
    const merged = mergeReissuedPostings(
      history({
        "ub:1": record([[day(0), day(10)]]),
        "ub:2": record([[day(10), null]]),
        "ub:3": record([[day(10), null]]),
      }),
    );
    expect(merged.jobs).toEqual({
      "ub:2": record([[day(0), null]]),
      "ub:3": record([[day(10), null]]),
    });
  });

  it("leaves a different title, source, or snapshot alone", () => {
    const jobs = {
      "ub:1": record([[day(0), day(10)]]),
      "ub:2": record([[day(10), null]], { title: "Painter" }),
      "bsc:3": record([[day(10), null]], { sourceId: "bsc" }),
      "ub:4": record([[day(11), null]]),
      "ub:5": record([[day(0), day(10)]], { title: null }),
      "ub:6": record([[day(10), null]], { title: null }),
    };
    expect(mergeReissuedPostings(history(jobs)).jobs).toEqual(jobs);
  });
});
