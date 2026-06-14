import { describe, expect, it } from "vitest";

import type { Opportunity } from "@/data/buffalo-opportunities";
import {
  DEADLINE_PASSED_STATUS,
  effectiveStatus,
  isDeadlinePast,
  withEffectiveStatus,
} from "@/lib/opportunityFreshness";

const NOW = new Date("2026-06-13T12:00:00.000Z");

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
    lastVerified: null,
    deadline: null,
    isRolling: false,
    ...overrides,
  };
}

describe("isDeadlinePast", () => {
  it("is false when there is no ISO deadline", () => {
    expect(isDeadlinePast(opp({ deadline: null }), NOW)).toBe(false);
  });

  it("is false on the deadline's own day (still open that day)", () => {
    expect(isDeadlinePast(opp({ deadline: "2026-06-13" }), NOW)).toBe(false);
  });

  it("is true for a deadline before today", () => {
    expect(isDeadlinePast(opp({ deadline: "2026-06-12" }), NOW)).toBe(true);
  });

  it("is false for a future deadline", () => {
    expect(isDeadlinePast(opp({ deadline: "2026-12-01" }), NOW)).toBe(false);
  });

  it("is false for a malformed deadline (never coerced)", () => {
    expect(isDeadlinePast(opp({ deadline: "soon" }), NOW)).toBe(false);
  });
});

describe("effectiveStatus", () => {
  it("flips an open-reading status to deadline-passed when the deadline is past", () => {
    expect(
      effectiveStatus(
        opp({ status: "open-2026", deadline: "2026-01-01" }),
        NOW,
      ),
    ).toBe(DEADLINE_PASSED_STATUS);
  });

  it("leaves an open status unchanged when the deadline is in the future", () => {
    expect(
      effectiveStatus(
        opp({ status: "open-2026", deadline: "2027-01-01" }),
        NOW,
      ),
    ).toBe("open-2026");
  });

  it("leaves an open status unchanged when there is no deadline", () => {
    expect(
      effectiveStatus(opp({ status: "rolling", deadline: null }), NOW),
    ).toBe("rolling");
  });

  it("never re-flips a status that already reads as over", () => {
    expect(
      effectiveStatus(
        opp({ status: "deadline-passed-2026", deadline: "2026-01-01" }),
        NOW,
      ),
    ).toBe("deadline-passed-2026");
    expect(
      effectiveStatus(
        opp({ status: "closed-verify", deadline: "2026-01-01" }),
        NOW,
      ),
    ).toBe("closed-verify");
  });
});

describe("withEffectiveStatus", () => {
  it("identity-returns the same object when nothing changes (cheap flip detection)", () => {
    const o = opp({ status: "rolling", deadline: null });
    expect(withEffectiveStatus(o, NOW)).toBe(o);
  });

  it("returns a new object with the flipped status on a past deadline", () => {
    const o = opp({ status: "open-2026", deadline: "2026-01-01" });
    const result = withEffectiveStatus(o, NOW);
    expect(result).not.toBe(o);
    expect(result.status).toBe(DEADLINE_PASSED_STATUS);
    // The original is untouched.
    expect(o.status).toBe("open-2026");
  });
});
