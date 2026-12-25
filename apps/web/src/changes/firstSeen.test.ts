import { describe, expect, it } from "vitest";

import {
  advanceLedger,
  assertFirstSeenStable,
  firstSeenMoves,
  firstSeenSince,
  REMOVED_RETENTION_DAYS,
  removedKeys,
  type FirstSeenEntries,
} from "./firstSeen";
import { advanceJobs } from "@/reports/snapshotChanges";

const MON = "2026-09-21T12:00:00.000Z";
const TUE = "2026-09-22T12:00:00.000Z";
const WED = "2026-09-23T12:00:00.000Z";

describe("first-seen ledger", () => {
  it("records first appearance and departure at snapshot time", () => {
    const monday = advanceLedger(
      {},
      { added: ["a", "b"], removed: [], rekeyed: [] },
      MON,
    );
    const tuesday = advanceLedger(
      monday,
      { added: ["c"], removed: ["a"], rekeyed: [] },
      TUE,
    );
    expect(tuesday).toEqual({
      a: { firstSeenAt: MON, removedAt: TUE },
      b: { firstSeenAt: MON, removedAt: null },
      c: { firstSeenAt: TUE, removedAt: null },
    });
    expect(removedKeys(tuesday)).toEqual(new Set(["a"]));
  });

  it("is idempotent, so rerunning a refresh step changes nothing", () => {
    const step = { added: ["a"], removed: ["b"], rekeyed: [] };
    const start = { b: { firstSeenAt: MON, removedAt: null } };
    const once = advanceLedger(start, step, TUE);
    expect(advanceLedger(once, step, WED)).toEqual(once);
  });

  it("keeps the original first-seen date when a removed record returns", () => {
    const ledger = advanceLedger(
      { a: { firstSeenAt: MON, removedAt: TUE } },
      { added: ["a"], removed: [], rekeyed: [] },
      WED,
    );
    expect(ledger).toEqual({ a: { firstSeenAt: MON, removedAt: null } });
  });

  it("carries first-seen across a key change", () => {
    const ledger = advanceLedger(
      { "launch-2026-10-01": { firstSeenAt: MON, removedAt: null } },
      {
        added: [],
        removed: [],
        rekeyed: [{ from: "launch-2026-10-01", to: "launch-2026-10-08" }],
      },
      TUE,
    );
    expect(ledger).toEqual({
      "launch-2026-10-08": { firstSeenAt: MON, removedAt: null },
    });
  });

  it(`forgets removed records after ${REMOVED_RETENTION_DAYS} days`, () => {
    const ledger = advanceLedger(
      {
        old: {
          firstSeenAt: "2026-05-01T00:00:00.000Z",
          removedAt: "2026-06-01T00:00:00.000Z",
        },
        recent: { firstSeenAt: MON, removedAt: TUE },
      },
      { added: [], removed: [], rekeyed: [] },
      WED,
    );
    expect(Object.keys(ledger)).toEqual(["recent"]);
  });

  it("selects present records first seen inside the window", () => {
    const recent = firstSeenSince(
      {
        old: { firstSeenAt: MON, removedAt: null },
        fresh: { firstSeenAt: WED, removedAt: null },
        gone: { firstSeenAt: WED, removedAt: WED },
      },
      TUE,
    );
    expect([...recent]).toEqual([["fresh", WED]]);
  });

  it("keeps the earlier date when a key change lands on a key it knew", () => {
    const ledger = advanceLedger(
      {
        old: { firstSeenAt: MON, removedAt: null },
        returning: { firstSeenAt: TUE, removedAt: TUE },
      },
      { added: [], removed: [], rekeyed: [{ from: "old", to: "returning" }] },
      WED,
    );
    expect(ledger).toEqual({
      returning: { firstSeenAt: MON, removedAt: null },
    });
  });

  it("never moves a first-seen date later, whatever the step", () => {
    const start: FirstSeenEntries = {
      a: { firstSeenAt: MON, removedAt: null },
      b: { firstSeenAt: MON, removedAt: TUE },
      c: { firstSeenAt: TUE, removedAt: null },
    };
    const steps = [
      { added: ["a", "b", "c", "d"], removed: [], rekeyed: [] },
      { added: [], removed: ["a", "c"], rekeyed: [] },
      { added: [], removed: [], rekeyed: [{ from: "a", to: "c" }] },
      { added: ["b"], removed: [], rekeyed: [{ from: "c", to: "b" }] },
    ];
    for (const step of steps) {
      const next = advanceLedger(start, step, WED);
      expect(firstSeenMoves(start, next).later).toBe(0);
    }
  });

  it("carries a re-issued job ID's first-seen date to the new ID", () => {
    const job = (id: string, title: string) => ({
      id: `ub:${id}`,
      sourceId: "ub",
      title,
    });
    const ledger = advanceJobs(
      {
        "ub:1": { firstSeenAt: MON, removedAt: null },
        "ub:2": { firstSeenAt: MON, removedAt: null },
        "ub:3": { firstSeenAt: MON, removedAt: null },
      },
      {
        generatedAt: TUE,
        records: [
          job("1", "Lab Technician"),
          job("2", "Nurse"),
          job("3", "Nurse"),
        ],
      },
      {
        generatedAt: WED,
        records: [
          job("11", "Lab  technician"),
          job("12", "Nurse"),
          job("13", "Nurse"),
        ],
      },
    );
    expect(ledger).toEqual({
      // One posting left and one arrived with the same title: same posting.
      "ub:11": { firstSeenAt: MON, removedAt: null },
      // Two shared a title, so neither pairing is certain; both read as new.
      "ub:2": { firstSeenAt: MON, removedAt: WED },
      "ub:3": { firstSeenAt: MON, removedAt: WED },
      "ub:12": { firstSeenAt: WED, removedAt: null },
      "ub:13": { firstSeenAt: WED, removedAt: null },
    });
  });
});

describe("first-seen guard", () => {
  const entries = (count: number, at: string): FirstSeenEntries =>
    Object.fromEntries(
      Array.from({ length: count }, (_, index) => [
        `job-${index}`,
        { firstSeenAt: at, removedAt: null },
      ]),
    );
  const ledger = (jobs: FirstSeenEntries) => ({ jobs, events: {} });

  it("lets a normal fold through: new keys, removals, a few carried dates", () => {
    const before = entries(100, MON);
    const after = advanceLedger(
      before,
      { added: ["fresh"], removed: ["job-1"], rekeyed: [] },
      WED,
    );
    expect(() =>
      assertFirstSeenStable(ledger(before), ledger(after)),
    ).not.toThrow();
    const fewEarlier = {
      ...before,
      ...entries(5, "2026-09-01T00:00:00.000Z"),
    };
    expect(() =>
      assertFirstSeenStable(ledger(before), ledger(fewEarlier)),
    ).not.toThrow();
  });

  it("refuses a fold that rewrites more than 5% of the dates", () => {
    const before = entries(100, MON);
    const reset = { ...before, ...entries(6, "2026-09-01T00:00:00.000Z") };
    expect(() => assertFirstSeenStable(ledger(before), ledger(reset))).toThrow(
      /6 of 100 first-seen dates moved \(6\.0%, limit 5%\)/u,
    );
  });

  it("refuses any date moved later, the shape of a ledger reset", () => {
    const before = entries(100, MON);
    const later = { ...before, "job-0": { firstSeenAt: WED, removedAt: null } };
    expect(() => assertFirstSeenStable(ledger(before), ledger(later))).toThrow(
      /1 of them later/u,
    );
  });
});
