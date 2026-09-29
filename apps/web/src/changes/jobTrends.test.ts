import { describe, expect, it } from "vitest";

import type { JobHistory, JobHistoryRecord } from "./jobHistory";
import { isTechRecord, jobTrends } from "./jobTrends";

const SUN = "2026-09-20T15:00:00.000Z";
const MON = "2026-09-21T15:00:00.000Z";
const TUE = "2026-09-22T15:00:00.000Z";
const THU = "2026-09-24T15:00:00.000Z";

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
    sector: "technology",
    workMode: "onsite",
    seniority: null,
    degree: null,
    occupation: null,
    pay: null,
    intervals: spans.map(([listedAt, removedAt]) => ({ listedAt, removedAt })),
    ...overrides,
  };
}

// Acme was first collected Sunday; Bolt on Tuesday. No snapshot ran Wednesday.
const HISTORY: JobHistory = {
  updatedAt: THU,
  snapshots: [SUN, MON, TUE, THU],
  jobs: {
    "acme:1": record([[SUN, TUE]]),
    "acme:2": record([[MON, THU]], {
      seniority: "entry",
      pay: { min: 50_000, max: 70_000, period: "year", currency: "USD" },
    }),
    "acme:3": record([
      [SUN, MON],
      [TUE, null],
    ]),
    "bolt:1": record([[TUE, null]], {
      sourceId: "bolt",
      employer: "Bolt",
      canonicalEmployer: "bolt",
      sector: "manufacturing",
      pay: { min: 20, max: null, period: "hour", currency: "USD" },
    }),
  },
};

const trends = jobTrends(HISTORY, { from: "2026-09-21", to: "2026-09-24" });

describe("job trends", () => {
  it("counts listed, opened, and closed postings per Buffalo day", () => {
    expect(trends.daily).toEqual([
      {
        date: "2026-09-21",
        observed: true,
        active: 2,
        opened: 1,
        reopened: 0,
        onboarded: 0,
        closed: 1,
      },
      {
        date: "2026-09-22",
        observed: true,
        active: 3,
        opened: 1,
        reopened: 1,
        onboarded: 1,
        closed: 1,
      },
      {
        date: "2026-09-23",
        observed: false,
        active: null,
        opened: 0,
        reopened: 0,
        onboarded: 0,
        closed: 0,
      },
      {
        date: "2026-09-24",
        observed: true,
        active: 2,
        opened: 0,
        reopened: 0,
        onboarded: 0,
        closed: 1,
      },
    ]);
    expect(trends.missingDays).toEqual(["2026-09-23"]);
    expect(trends.totals).toEqual({
      opened: 2,
      reopened: 1,
      onboarded: 1,
      closed: 3,
    });
    expect(trends.active).toBe(4);
  });

  it("leaves postings listed before their source was collected out of days open", () => {
    expect(trends.medianDaysOpen).toEqual({ days: 3, postings: 1 });
  });

  it("reports disclosed pay share and median annualized pay", () => {
    expect(trends.pay).toEqual({ disclosedShare: 0.5, medianAnnual: 50_800 });
  });

  it("breaks the same counts down by employer, sector, and seniority", () => {
    expect(trends.by.employer).toEqual([
      {
        value: "acme",
        label: "Acme Corp",
        active: 3,
        opened: 2,
        closed: 3,
        disclosedShare: 1 / 3,
        medianAnnual: 60_000,
      },
      {
        value: "bolt",
        label: "Bolt",
        active: 1,
        opened: 0,
        closed: 0,
        disclosedShare: 1,
        medianAnnual: 41_600,
      },
    ]);
    expect(
      trends.by.sector.map((group) => [group.value, group.active]),
    ).toEqual([
      ["technology", 3],
      ["manufacturing", 1],
    ]);
    expect(
      trends.by.seniority.map((group) => [group.value, group.active]),
    ).toEqual([
      [null, 3],
      ["entry", 1],
    ]);
  });

  it("groups by occupation and by tech, leaving uncoded postings null", () => {
    const coded: JobHistory = {
      ...HISTORY,
      jobs: {
        ...HISTORY.jobs,
        "acme:1": record([[SUN, TUE]], {
          occupation: { code: "15-1252.00", title: "Software Developers" },
        }),
        "acme:2": record([[MON, THU]], {
          occupation: { code: "13-2011.00", title: "Accountants and Auditors" },
        }),
      },
    };
    const all = jobTrends(coded, { from: "2026-09-21", to: "2026-09-24" });
    expect(
      all.by.occupation.map((group) => [group.value, group.label]),
    ).toEqual([
      [null, null],
      ["13-2011.00", "Accountants and Auditors"],
      ["15-1252.00", "Software Developers"],
    ]);
    expect(all.by.tech.map((group) => [group.value, group.active])).toEqual([
      [null, 2],
      ["other", 1],
      ["tech", 1],
    ]);

    const tech = jobTrends(
      coded,
      { from: "2026-09-21", to: "2026-09-24" },
      isTechRecord,
    );
    expect(tech.active).toBe(1);
    expect(tech.totals).toEqual({
      opened: 0,
      reopened: 0,
      onboarded: 0,
      closed: 1,
    });
    // Listed when Acme was first collected, so its true listing date is unknown.
    expect(tech.medianDaysOpen).toEqual({ days: null, postings: 0 });
  });

  it("returns empty trends for a range before any snapshot", () => {
    const empty = jobTrends(HISTORY, { from: "2026-08-01", to: "2026-08-02" });
    expect(empty.active).toBe(0);
    expect(empty.missingDays).toEqual(["2026-08-01", "2026-08-02"]);
    expect(empty.pay).toEqual({ disclosedShare: null, medianAnnual: null });
    expect(empty.by.employer).toEqual([]);
  });
});
