import { describe, expect, it } from "vitest";

import { addEvidence, repairFirstSeen } from "./firstSeenRepair";

const SEP = "2026-09-11T12:00:00.000Z";
const OCT = "2026-10-13T12:00:00.000Z";
const LATE = "2026-10-25T23:03:31.861Z";

describe("first-seen repair", () => {
  it("moves a date to the earliest evidence and never later", () => {
    const repair = repairFirstSeen(
      {
        reissued: { firstSeenAt: LATE, removedAt: null },
        settled: { firstSeenAt: SEP, removedAt: null },
        unknown: { firstSeenAt: LATE, removedAt: null },
      },
      {
        git: new Map([
          ["reissued", OCT],
          ["settled", OCT],
        ]),
        history: new Map([["reissued", SEP]]),
      },
    );
    expect(repair.entries).toEqual({
      reissued: { firstSeenAt: SEP, removedAt: null },
      settled: { firstSeenAt: SEP, removedAt: null },
      unknown: { firstSeenAt: LATE, removedAt: null },
    });
    expect(repair.changes).toEqual([
      { key: "reissued", before: LATE, after: SEP, evidence: "history" },
    ]);
  });

  it("is idempotent and adds no keys", () => {
    const evidence = {
      git: new Map([
        ["a", SEP],
        ["gone", SEP],
      ]),
    };
    const once = repairFirstSeen(
      { a: { firstSeenAt: OCT, removedAt: null } },
      evidence,
    );
    const twice = repairFirstSeen(once.entries, evidence);
    expect(Object.keys(twice.entries)).toEqual(["a"]);
    expect(twice.changes).toEqual([]);
  });

  it("collects the earliest date per key across ledger versions", () => {
    const evidence = new Map<string, string>();
    addEvidence(evidence, { a: { firstSeenAt: OCT } });
    addEvidence(evidence, {
      a: { firstSeenAt: SEP },
      b: { firstSeenAt: LATE },
    });
    addEvidence(evidence, { a: { firstSeenAt: LATE } });
    expect(evidence).toEqual(
      new Map([
        ["a", SEP],
        ["b", LATE],
      ]),
    );
  });
});
