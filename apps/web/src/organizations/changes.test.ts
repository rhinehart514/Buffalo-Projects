import { describe, expect, it } from "vitest";

import { organizationChanges, organizationRecordMatcher } from "./changes";

import type { JobHistory, JobHistoryRecord } from "@/jobs/history/jobHistory";
import { organizationIdentity } from "@/publicData/identity";

const day = (n: number) =>
  `2026-10-${String(n).padStart(2, "0")}T15:00:00.000Z`;
// One snapshot a day from Oct 1 to Oct 23.
const snapshots = Array.from({ length: 23 }, (_, index) => day(index + 1));

function record(
  employer: string,
  intervals: JobHistoryRecord["intervals"],
  overrides: Partial<JobHistoryRecord> = {},
): JobHistoryRecord {
  return {
    sourceId: "kaleida",
    employer,
    canonicalEmployer: employer.toLowerCase(),
    title: "Nurse",
    regional: true,
    sector: "healthcare",
    workMode: "onsite",
    seniority: null,
    degree: null,
    occupation: null,
    pay: null,
    intervals,
    ...overrides,
  };
}

const history = (jobs: Record<string, JobHistoryRecord>): JobHistory => ({
  updatedAt: day(23),
  snapshots,
  jobs,
});

const kaleida = organizationIdentity("Kaleida Health").id;

describe("organizationChanges", () => {
  const jobs = {
    // Existed since the first snapshot: coverage, not hiring.
    "kaleida:old": record("Kaleida Health", [
      { listedAt: day(1), removedAt: null },
    ]),
    // Opened Oct 20, still up.
    "kaleida:new": record("Kaleida Health", [
      { listedAt: day(20), removedAt: null },
    ]),
    // Opened Oct 10, closed Oct 21.
    "kaleida:closed": record("Kaleida Health", [
      { listedAt: day(10), removedAt: day(21) },
    ]),
    // Listed, removed, listed again on Oct 22.
    "kaleida:again": record("Kaleida Health", [
      { listedAt: day(5), removedAt: day(12) },
      { listedAt: day(22), removedAt: null },
    ]),
    "other:new": record(
      "Catholic Health",
      [{ listedAt: day(21), removedAt: null }],
      { sourceId: "catholic" },
    ),
  };

  it("counts only this organization's openings and closings in each window", () => {
    const changes = organizationChanges(history(jobs), kaleida);
    expect(changes.asOf).toBe(day(23));
    expect(changes.week).toMatchObject({
      days: 7,
      from: "2026-10-17",
      to: "2026-10-23",
      opened: 2,
      reopened: 1,
      closed: 1,
    });
    expect(changes.month).toMatchObject({ days: 30, opened: 4, closed: 2 });
  });

  it("matches the employer by canonical identity, not spelling", () => {
    const changes = organizationChanges(
      history({
        ...jobs,
        "kaleida:alias": record("  Kaleida Health ", [
          { listedAt: day(22), removedAt: null },
        ]),
      }),
      kaleida,
    );
    expect(changes.week?.opened).toBe(3);
  });

  it("says nothing about a window with no snapshots", () => {
    const blind: JobHistory = {
      updatedAt: day(23),
      snapshots: [day(1), day(2)],
      jobs,
    };
    expect(organizationChanges(blind, kaleida).week).toBeNull();
  });

  it("reports zero for an organization with no postings in the history", () => {
    const changes = organizationChanges(
      history(jobs),
      organizationIdentity("Nobody Inc").id,
    );
    expect(changes.week).toMatchObject({ opened: 0, closed: 0, reopened: 0 });
    expect(changes.daysListed).toBeNull();
  });
});

describe("organizationRecordMatcher", () => {
  it("matches records by the canonical identity of the employer's name", () => {
    const acme = organizationIdentity("Acme Health").id;
    const matches = organizationRecordMatcher(acme);
    expect(matches(record("Acme Health", []))).toBe(true);
    expect(matches(record("  Acme Health  ", []))).toBe(true);
    expect(matches(record("Other Co", []))).toBe(false);
    expect(matches(record("", []))).toBe(false);
  });
});
