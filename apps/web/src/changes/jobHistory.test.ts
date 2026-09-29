import { describe, expect, it } from "vitest";

import {
  advanceJobHistory,
  EMPTY_JOB_HISTORY,
  JobHistorySnapshotSchema,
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

function fold(...snapshots: Array<[string, ObservedJob[]]>): JobHistory {
  return snapshots.reduce(
    (history, [generatedAt, jobs]) =>
      advanceJobHistory(history, { generatedAt, jobs }),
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
    const refreshed = advanceJobHistory(history, {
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
    });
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
