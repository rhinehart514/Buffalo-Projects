import { describe, expect, it } from "vitest";

import {
  advanceLedger,
  firstSeenSince,
  REMOVED_RETENTION_DAYS,
  removedKeys,
} from "./firstSeen";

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
});
