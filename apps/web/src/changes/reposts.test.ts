import { describe, expect, it } from "vitest";

import type { JobHistory, JobHistoryRecord } from "./jobHistory";
import { MIN_REPOST_SAMPLE, repostReport } from "./reposts";

const START = "2026-08-01T15:00:00.000Z";
const DAY_MS = 86_400_000;
const day = (offset: number) =>
  new Date(Date.parse(START) + offset * DAY_MS).toISOString();

function record(
  spans: Array<[listedAt: string, removedAt: string | null]>,
  overrides: Partial<JobHistoryRecord> = {},
): JobHistoryRecord {
  return {
    sourceId: "acme",
    employer: "Acme Corp",
    canonicalEmployer: "acme",
    title: "Analyst",
    regional: true,
    sector: "manufacturing",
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
    updatedAt: day(90),
    snapshots: Array.from({ length: 91 }, (_, offset) => day(offset)),
    jobs: {
      // Acme's source is first read on day 0.
      "acme:onboarded": record([[day(0), null]], { title: "Welder" }),
      ...jobs,
    },
  };
}

const kinds = (jobs: Record<string, JobHistoryRecord>) =>
  repostReport(history(jobs)).total;

describe("repostReport", () => {
  it("counts a same-ID return after a week away as relisted", () => {
    expect(
      kinds({
        "acme:1": record([
          [day(10), day(20)],
          [day(30), null],
        ]),
      }),
    ).toMatchObject({ open: 2, relisted: 1, reposted: 0, joinedMisses: 0 });
  });

  it("joins a same-ID return within a week as a collector miss", () => {
    expect(
      kinds({
        "acme:1": record([
          [day(10), day(20)],
          [day(23), null],
        ]),
      }),
    ).toMatchObject({ open: 2, new: 2, relisted: 0, joinedMisses: 1 });
  });

  it("counts a new ID for a title closed in the lookback as reposted", () => {
    expect(
      kinds({
        "acme:1": record([[day(10), day(40)]]),
        "acme:2": record([[day(45), null]]),
      }),
    ).toMatchObject({ open: 2, reposted: 1 });
  });

  it("does not count a title closed after the new posting opened", () => {
    expect(
      kinds({
        "acme:1": record([[day(10), day(60)]]),
        "acme:2": record([[day(45), null]]),
      }),
    ).toMatchObject({ open: 2, reposted: 0, new: 2 });
  });

  it("does not count the same title at another source", () => {
    expect(
      kinds({
        "acme:1": record([[day(10), day(40)]]),
        "other:2": record([[day(45), null]], { sourceId: "other" }),
      }),
    ).toMatchObject({ reposted: 0 });
  });

  it("marks long-running postings and ages that are only a floor", () => {
    expect(kinds({ "acme:1": record([[day(20), null]]) })).toMatchObject({
      open: 2,
      longRunning: 2,
      ageFloor: 1,
    });
  });

  it("leaves out postings outside WNY and small sectors", () => {
    const report = repostReport(
      history({ "acme:1": record([[day(80), null]], { regional: false }) }),
    );
    expect(report.total.open).toBe(1);
    expect(report.bySector).toEqual([]);
    const many = Object.fromEntries(
      Array.from({ length: MIN_REPOST_SAMPLE }, (_, i) => [
        `acme:${i}`,
        record([[day(80), null]], { title: `Role ${i}` }),
      ]),
    );
    expect(repostReport(history(many)).bySector).toMatchObject([
      { sector: "manufacturing", open: MIN_REPOST_SAMPLE + 1 },
    ]);
  });
});
