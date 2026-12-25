import { describe, expect, it } from "vitest";

import type { JobHistory, JobHistoryRecord } from "./jobHistory";
import { MIN_REPOST_SAMPLE, openPostingAges, repostReport } from "./reposts";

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

describe("openPostingAges", () => {
  const ages = (
    jobs: Record<string, JobHistoryRecord>,
    where?: (record: JobHistoryRecord) => boolean,
  ) => openPostingAges(history(jobs), where).postings;

  it("gives each open posting its age and how many times it came back", () => {
    const byKey = Object.fromEntries(
      ages({
        "acme:relisted": record([
          [day(10), day(20)],
          [day(30), day(40)],
          [day(50), null],
        ]),
        "acme:closed": record([[day(10), day(40)]], { title: "Cook" }),
        "acme:repost": record([[day(45), null]], { title: "Cook" }),
        "acme:fresh": record([[day(88), null]], { title: "Driver" }),
      }).map((posting) => [posting.key, posting]),
    );
    expect(byKey["acme:relisted"]).toMatchObject({
      days: 40,
      returns: 2,
      kind: "relisted",
      ageIsFloor: false,
    });
    expect(byKey["acme:repost"]).toMatchObject({ days: 45, returns: 1 });
    expect(byKey["acme:fresh"]).toMatchObject({ days: 2, returns: 0 });
    expect(byKey["acme:onboarded"]).toMatchObject({ ageIsFloor: true });
    expect(byKey["acme:closed"]).toBeUndefined();
  });

  it("reads only the postings it is asked about, and finds reposts among them", () => {
    const jobs = {
      "acme:closed": record([[day(10), day(40)]]),
      "acme:repost": record([[day(45), null]]),
      "other:1": record([[day(5), null]], {
        sourceId: "other",
        employer: "Other Co",
      }),
    };
    const own = ages(jobs, (record) => record.employer === "Acme Corp");
    expect(own.map((posting) => posting.key).sort()).toEqual([
      "acme:onboarded",
      "acme:repost",
    ]);
    expect(own.find((posting) => posting.key === "acme:repost")?.kind).toBe(
      "reposted",
    );
  });
});
