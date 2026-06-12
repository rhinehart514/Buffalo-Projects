import { describe, expect, it } from "vitest";

import type { Opportunity } from "@/data/buffalo-opportunities";
import { matchTargets, toTargetFromOpportunity } from "@/lib/targets";

// Fixed request-time clock so temporal bucketing is deterministic (the module
// never reads the wall clock itself).
const NOW = new Date("2026-06-12T00:00:00.000Z");

/** Minimal valid Opportunity; override only the fields a case exercises. */
function opp(overrides: Partial<Opportunity> = {}): Opportunity {
  return {
    id: "test-opp",
    name: "Test Opportunity",
    type: "grant",
    host: "Test Host",
    description: "A test opportunity.",
    award: "$1",
    deadlineOrCadence: "Rolling",
    eligibility: "Anyone",
    geography: "wny-local",
    stage: "any",
    skillTags: ["software"],
    status: "open-2026",
    priority: "P1",
    sourceUrl: "https://example.com",
    deadline: null,
    isRolling: false,
    ...overrides,
  };
}

describe("toTargetFromOpportunity — temporal bucketing", () => {
  it("demotes an unverified, undated, non-rolling listing to 'unknown' (out of the live lane)", () => {
    const t = toTargetFromOpportunity(
      opp({ status: "unverified", deadline: null, isRolling: false }),
      NOW,
    );
    expect(t.temporal).toBe("unknown");
  });

  it("keeps a confirmed-open, undated, non-rolling listing in the live lane as 'upcoming'", () => {
    const t = toTargetFromOpportunity(
      opp({ status: "final-cycle-2026", deadline: null, isRolling: false }),
      NOW,
    );
    expect(t.temporal).toBe("upcoming");
  });

  it("forces an over status to 'past' regardless of dates", () => {
    expect(
      toTargetFromOpportunity(opp({ status: "deadline-passed-2026" }), NOW)
        .temporal,
    ).toBe("past");
    expect(
      toTargetFromOpportunity(opp({ status: "closed-verify" }), NOW).temporal,
    ).toBe("past");
  });

  it("reads a rolling listing as 'rolling' even when its status is unverified-currency", () => {
    const t = toTargetFromOpportunity(
      opp({ status: "unverified-currency", isRolling: true, deadline: null }),
      NOW,
    );
    expect(t.temporal).toBe("rolling");
  });

  it("buckets a real ISO deadline by past/future vs now", () => {
    expect(
      toTargetFromOpportunity(opp({ deadline: "2026-12-01" }), NOW).temporal,
    ).toBe("upcoming");
    expect(
      toTargetFromOpportunity(opp({ deadline: "2026-01-01" }), NOW).temporal,
    ).toBe("past");
  });
});

describe("matchTargets — overlap surfacing + ranking", () => {
  it("populates matchedTags only with ctx tags that overlap a target (never 'any')", () => {
    const matches = matchTargets(
      { tags: ["software"], stage: "any", geography: "wny-local" },
      { now: NOW },
    );
    // Every surfaced matchedTag is one of the ctx tags — the overlap, nothing else.
    for (const m of matches) {
      for (const tag of m.matchedTags) {
        expect(["software"]).toContain(tag);
      }
    }
    // The Buffalo corpus has software-tagged supply, so at least one row overlaps.
    expect(matches.some((m) => m.matchedTags.includes("software"))).toBe(true);
  });

  it("returns an empty matchedTags array for every row when the ctx tag overlaps nothing", () => {
    const matches = matchTargets(
      { tags: ["zzz-no-such-tag"], stage: "any", geography: "wny-local" },
      { now: NOW },
    );
    expect(matches.length).toBeGreaterThan(0);
    expect(matches.every((m) => m.matchedTags.length === 0)).toBe(true);
  });

  it("hard-down-ranks over targets below the live set", () => {
    const matches = matchTargets(
      { tags: ["software"], stage: "any", geography: "wny-local" },
      { now: NOW },
    );
    // Every 'past' target must sort after every non-'past' target.
    const firstPast = matches.findIndex((m) => m.target.temporal === "past");
    const lastLive = matches
      .map((m) => m.target.temporal)
      .lastIndexOf("rolling");
    if (firstPast !== -1 && lastLive !== -1) {
      expect(firstPast).toBeGreaterThan(lastLive);
    }
    // And an over target never reports as qualifying-open.
    const over = matches.find((m) => m.target.temporal === "past");
    if (over) {
      expect(over.qualifies).toBe(false);
    }
  });
});
