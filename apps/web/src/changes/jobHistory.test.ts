import { describe, expect, it } from "vitest";

import {
  advanceJobHistory,
  correctJobHistory,
  EMPTY_JOB_HISTORY,
  JobHistorySnapshotSchema,
  publishedJobHistory,
  type JobHistory,
  type JobHistorySnapshot,
} from "./jobHistory";

const MON = "2026-09-21T15:00:00.000Z";
const TUE = "2026-09-22T15:00:00.000Z";
const WED = "2026-09-23T15:00:00.000Z";

const span = (listedAt: string, removedAt: string | null) => ({
  listedAt,
  removedAt,
});

type ObservedJob = JobHistorySnapshot["jobs"][number];

function job(id: string, overrides: Partial<ObservedJob> = {}): ObservedJob {
  return {
    id,
    sourceId: "m-and-t",
    title: "Analyst",
    employer: "M&T Bank",
    canonicalEmployer: "m t bank",
    location: {
      original: "Buffalo, NY",
      display: "Buffalo, NY",
      city: "Buffalo",
      region: "NY",
    },
    sector: "finance_insurance",
    workMode: "onsite",
    compensation: null,
    ...overrides,
  };
}

/** Every Jev decision published, so these tests read the history's logic. */
const ALL_PUBLISHED = {
  descriptionPay: true,
  degree: true,
  workMode: true,
  seniority: true,
};
const NONE_PUBLISHED = {
  descriptionPay: false,
  degree: false,
  workMode: false,
  seniority: false,
};

function fold(...snapshots: Array<[string, ObservedJob[]]>): JobHistory {
  return snapshots.reduce(
    (history, [generatedAt, jobs]) =>
      advanceJobHistory(history, { generatedAt, jobs }, ALL_PUBLISHED),
    EMPTY_JOB_HISTORY,
  );
}

describe("job history", () => {
  it("opens and closes listed spans at snapshot time", () => {
    const history = fold([MON, [job("a"), job("b")]], [TUE, [job("b")]]);
    expect(history.updatedAt).toBe(TUE);
    expect(history.snapshots).toEqual([MON, TUE]);
    expect(history.jobs.a?.intervals).toEqual([span(MON, TUE)]);
    expect(history.jobs.b?.intervals).toEqual([span(MON, null)]);
  });

  it("never forgets a removed posting and records a reposting as a new span", () => {
    const history = fold([MON, [job("a")]], [TUE, []], [WED, [job("a")]]);
    expect(history.jobs.a?.intervals).toEqual([
      span(MON, TUE),
      span(WED, null),
    ]);
  });

  it("keys postings like the first-seen ledger", () => {
    const history = fold([MON, [job("", { id: null, title: "Teller" })]]);
    expect(Object.keys(history.jobs)).toEqual(["m-and-t:Teller"]);
  });

  it("is idempotent and ignores snapshots older than the history", () => {
    const history = fold([MON, [job("a")]], [TUE, [job("b")]]);
    expect(
      advanceJobHistory(history, { generatedAt: TUE, jobs: [job("b")] }),
    ).toEqual(history);
    expect(
      advanceJobHistory(history, { generatedAt: MON, jobs: [job("c")] }),
    ).toBe(history);
  });

  it("refreshes attributes from a same-time snapshot without moving spans", () => {
    const history = fold([MON, [job("a")]]);
    const refreshed = advanceJobHistory(
      history,
      {
        generatedAt: MON,
        jobs: [
          job("a", {
            classified: {
              degree: null,
              workMode: null,
              seniority: { value: "entry" },
            },
          }),
          job("new"),
        ],
      },
      ALL_PUBLISHED,
    );
    expect(refreshed.jobs.a).toMatchObject({
      seniority: "entry",
      intervals: [span(MON, null)],
    });
    expect(refreshed.jobs.new).toBeUndefined();
    expect(refreshed.snapshots).toEqual([MON]);
  });

  it("keeps the latest attributes, dropping unstated classifications", () => {
    const history = fold(
      [MON, [job("a", { title: "Analyst I" })]],
      [
        TUE,
        [
          job("a", {
            title: "Analyst II",
            workMode: "unknown",
            facts: {
              pay: {
                value: {
                  min: 70_000,
                  max: 90_000,
                  period: "year",
                  currency: "USD",
                },
              },
            },
            classified: {
              degree: { value: "unstated" },
              workMode: { value: "hybrid" },
              seniority: { value: "mid" },
            },
          }),
        ],
      ],
    );
    expect(history.jobs.a).toMatchObject({
      title: "Analyst II",
      workMode: "hybrid",
      seniority: "mid",
      degree: null,
      pay: { min: 70_000, max: 90_000, period: "year", currency: "USD" },
    });
  });

  it("keeps out decisions that are not published and description pay", () => {
    const observed = job("a", {
      workMode: "unknown",
      facts: {
        pay: {
          value: { min: 20, max: 25, period: "hour", currency: "USD" },
          origin: "description",
        },
      },
      classified: {
        degree: { value: "required" },
        workMode: { value: "hybrid" },
        seniority: { value: "mid" },
      },
    });
    const history = advanceJobHistory(
      EMPTY_JOB_HISTORY,
      { generatedAt: MON, jobs: [observed] },
      NONE_PUBLISHED,
    );
    expect(history.jobs.a).toMatchObject({
      workMode: "unknown",
      seniority: null,
      degree: null,
      pay: null,
    });
    const recorded = fold([MON, [observed]]);
    expect(publishedJobHistory(recorded, NONE_PUBLISHED).jobs.a).toMatchObject({
      seniority: null,
      degree: null,
    });
    expect(publishedJobHistory(recorded, ALL_PUBLISHED).jobs.a).toMatchObject({
      seniority: "mid",
      degree: "required",
    });
  });

  it("drops an employer opted out since the history was written, at read", () => {
    const history = fold([MON, [job("a"), job("b")]]);
    // Written before Floe opted out: the refresh never saw the opt-out.
    const stale = {
      ...history,
      jobs: {
        ...history.jobs,
        b: { ...history.jobs.b!, employer: "Floe", canonicalEmployer: "floe" },
      },
    };
    expect(Object.keys(publishedJobHistory(stale).jobs)).toEqual(["a"]);
  });

  it("marks postings outside Western New York by the public index's rule", () => {
    const history = fold([
      MON,
      [
        job("a"),
        job("b", {
          location: {
            original: "Austin, TX",
            display: "Austin, TX",
            city: "Austin",
            region: "TX",
          },
        }),
      ],
    ]);
    expect(history.jobs.a?.regional).toBe(true);
    expect(history.jobs.b?.regional).toBe(false);
  });

  it("records the occupation code, null before postings were coded", () => {
    const occupation = { code: "15-1252.00", title: "Software Developers" };
    const history = fold(
      [MON, [job("a")]],
      [
        TUE,
        [
          job("a", {
            classified: {
              degree: null,
              workMode: null,
              seniority: null,
              occupation: { value: occupation },
            },
          }),
          job("b", {
            classified: {
              degree: null,
              workMode: null,
              seniority: null,
              occupation: { value: null },
            },
          }),
        ],
      ],
    );
    expect(fold([MON, [job("a")]]).jobs.a?.occupation).toBeNull();
    expect(history.jobs.a?.occupation).toEqual(occupation);
    expect(history.jobs.b?.occupation).toBeNull();
  });

  it("reads disclosed pay from snapshots written before facts existed", () => {
    const compensation = {
      original: "$20/hour",
      currency: "USD",
      min: 20,
      max: null,
      period: "hour" as const,
      provenance: "disclosed" as const,
    };
    const history = fold([
      MON,
      [
        job("a", { compensation }),
        job("b", {
          compensation: { ...compensation, provenance: "estimated" as const },
        }),
      ],
    ]);
    expect(history.jobs.a?.pay).toEqual({
      min: 20,
      max: null,
      period: "hour",
      currency: "USD",
    });
    expect(history.jobs.b?.pay).toBeNull();
  });

  it("parses a snapshot with fields the history does not read", () => {
    const snapshot = JobHistorySnapshotSchema.parse({
      schemaVersion: 1,
      generatedAt: MON,
      jobs: [{ ...job("a"), url: "https://example.com", facts: undefined }],
    });
    expect(snapshot.jobs[0]).not.toHaveProperty("url");
  });

  it("rejects duplicate keys in one snapshot", () => {
    expect(() => fold([MON, [job("a"), job("a")]])).toThrow(/duplicate key/);
  });
});

describe("job history corrections", () => {
  const BEFORE_FIX = "2026-10-13T21:44:15.283Z";
  const FIX = "2026-10-14T15:30:53.908Z";
  const LATER = "2026-10-15T15:00:00.000Z";
  const pay = (min: number, max: number) => ({
    original: null,
    currency: "USD",
    min,
    max,
    period: "year" as const,
    provenance: "unknown" as const,
  });
  const fortyThreeNorth = (id: string, min: number, max: number) =>
    job(id, {
      sourceId: "43north-jobs-43north-org-jobs",
      employer: "Example Portfolio Co",
      canonicalEmployer: "example portfolio co",
      compensation: pay(min, max),
    });

  it("leaves out employers that asked to be removed, from any source", () => {
    const history = fold([
      MON,
      [
        job("a"),
        job("b", { employer: "Floe", canonicalEmployer: "floe" }),
        job("c", { employer: "FLOE", canonicalEmployer: null }),
      ],
    ]);
    expect(Object.keys(history.jobs)).toEqual(["a"]);
    expect(
      Object.keys(
        correctJobHistory({
          ...history,
          jobs: {
            ...history.jobs,
            b: { ...history.jobs.a!, canonicalEmployer: "floe" },
          },
        }).jobs,
      ),
    ).toEqual(["a"]);
  });

  it("clears 43North pay read before the estimate fix, keeping later reads", () => {
    const history = fold(
      [
        BEFORE_FIX,
        [
          fortyThreeNorth("closed", 90_000, 220_000),
          fortyThreeNorth("open", 90_000, 130_000),
        ],
      ],
      [FIX, [fortyThreeNorth("open", 90_000, 130_000)]],
    );
    expect(history.jobs.closed?.pay).toBeNull();
    expect(history.jobs.open?.pay).toEqual({
      min: 90_000,
      max: 130_000,
      period: "year",
      currency: "USD",
    });
  });

  it("keeps other sources' pay before the fix", () => {
    const history = fold([
      BEFORE_FIX,
      [job("a", { compensation: pay(50_000, 60_000) })],
    ]);
    expect(history.jobs.a?.pay).not.toBeNull();
  });

  it("restores a frozen edition's pay only when a later read confirmed it", () => {
    const frozen: JobHistory = {
      updatedAt: BEFORE_FIX,
      snapshots: [BEFORE_FIX],
      jobs: {
        same: {
          sourceId: "43north-jobs-43north-org-jobs",
          employer: "Example Portfolio Co",
          canonicalEmployer: "example portfolio co",
          title: "Engineer",
          regional: true,
          sector: "technology",
          workMode: "onsite",
          seniority: null,
          degree: null,
          occupation: null,
          pay: { min: 90_000, max: 130_000, period: "year", currency: "USD" },
          intervals: [span(BEFORE_FIX, null)],
        },
      },
    };
    frozen.jobs.estimate = {
      ...frozen.jobs.same!,
      pay: { min: 90_000, max: 220_000, period: "year", currency: "USD" },
    };
    frozen.jobs.gone = frozen.jobs.same!;
    const verified: JobHistory = {
      updatedAt: LATER,
      snapshots: [BEFORE_FIX, FIX, LATER],
      jobs: {
        same: { ...frozen.jobs.same!, intervals: [span(BEFORE_FIX, null)] },
        // The fixed collector dropped the estimate.
        estimate: {
          ...frozen.jobs.estimate,
          pay: null,
          intervals: [span(BEFORE_FIX, null)],
        },
        // Closed before the fix, so never re-read.
        gone: { ...frozen.jobs.same!, intervals: [span(BEFORE_FIX, FIX)] },
      },
    };
    const corrected = correctJobHistory(frozen, verified);
    expect(corrected.jobs.same?.pay).toEqual(frozen.jobs.same!.pay);
    expect(corrected.jobs.estimate?.pay).toBeNull();
    expect(corrected.jobs.gone?.pay).toBeNull();
    expect(correctJobHistory(frozen).jobs.same?.pay).toBeNull();
  });
});
