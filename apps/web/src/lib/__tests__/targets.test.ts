import { describe, expect, it } from "vitest";

import type {
  Opportunity,
  OpportunitySource,
} from "@/data/buffalo-opportunities";
import {
  buildAgentMatchPacket,
  deriveAgentRecordSignal,
  matchTargets,
  toTargetFromOpportunity,
  validateAgentAssessments,
} from "@/lib/targets";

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
    lastVerified: null,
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

// A pluggable source so the agent-matcher tests run against a known, tiny
// corpus instead of the full live one — deterministic + isolated.
function source(opps: Opportunity[]): OpportunitySource {
  return { id: "test", getOpportunities: () => Promise.resolve(opps) };
}

describe("deriveAgentRecordSignal — the agent's record view", () => {
  it("carries tags, stage, geography, project count, and recent shipped work", () => {
    const signal = deriveAgentRecordSignal(
      { track: "operator", tags: ["civic"] },
      [{ primarySkills: ["software", "ai"] }],
      [{ title: "Shipped v1", note: "launched", sourceUrl: "https://x.dev" }],
    );
    expect(signal.tags).toEqual(
      expect.arrayContaining(["civic", "software", "ai"]),
    );
    expect(signal.stage).toBe("early-founder");
    expect(signal.geography).toBe("wny-local");
    expect(signal.projectCount).toBe(1);
    expect(signal.recentWork[0]?.title).toBe("Shipped v1");
  });

  it("caps recent work to 10 entries", () => {
    const work = Array.from({ length: 25 }, (_, i) => ({ title: `w${i}` }));
    const signal = deriveAgentRecordSignal({ track: "builder" }, [], work);
    expect(signal.recentWork).toHaveLength(10);
  });
});

describe("buildAgentMatchPacket — rich reasoning packet", () => {
  const live = opp({
    id: "live-1",
    status: "open-2026",
    deadline: "2026-12-01",
  });
  const past = opp({ id: "past-1", status: "deadline-passed-2026" });
  const unverified = opp({
    id: "unverified-1",
    status: "unverified",
    deadline: null,
    isRolling: false,
  });

  it("excludes past and unverifiable-undated targets from the agent's actionable set", async () => {
    const packet = await buildAgentMatchPacket(
      deriveAgentRecordSignal({ track: "builder" }, []),
      { now: NOW, source: source([live, past, unverified]) },
    );
    const ids = packet.targets.map((t) => t.id);
    expect(ids).toContain("live-1");
    expect(ids).not.toContain("past-1");
    expect(ids).not.toContain("unverified-1");
  });

  it("hands each target its why-axes and freshness, plus honesty rules", async () => {
    const packet = await buildAgentMatchPacket(
      deriveAgentRecordSignal({ track: "builder" }, []),
      { now: NOW, source: source([live]) },
    );
    const t = packet.targets.find((x) => x.id === "live-1");
    expect(t?.whyAxes.domain).toContain("software");
    expect(t?.whyAxes.timing).toBeTruthy();
    expect(Object.prototype.hasOwnProperty.call(t ?? {}, "lastVerified")).toBe(
      true,
    );
    expect(
      packet.honesty.some((h) => h.toLowerCase().includes("never invent")),
    ).toBe(true);
  });
});

describe("validateAgentAssessments — write-back fabrication guard", () => {
  const live = opp({
    id: "live-1",
    status: "open-2026",
    deadline: "2026-12-01",
  });
  const past = opp({ id: "past-1", status: "deadline-passed-2026" });

  it("accepts an assessment for a real, open target and tags it agent-sourced", async () => {
    const { matches, rejected } = await validateAgentAssessments(
      [
        {
          opportunityId: "live-1",
          why: ["fits your software work"],
          fit: "strong",
        },
      ],
      { now: NOW, source: source([live, past]) },
    );
    expect(matches).toHaveLength(1);
    expect(matches[0]?.source).toBe("agent");
    expect(matches[0]?.fit.agentFit).toBe("strong");
    expect(matches[0]?.fit.reasons).toContain("fits your software work");
    expect(rejected).toHaveLength(0);
  });

  it("rejects a fabricated opportunityId — never surfaces invented supply", async () => {
    const { matches, rejected } = await validateAgentAssessments(
      [{ opportunityId: "totally-made-up", why: ["trust me"] }],
      { now: NOW, source: source([live]) },
    );
    expect(matches).toHaveLength(0);
    expect(rejected[0]?.reason).toContain("no such opportunity");
  });

  it("rejects a real-but-closed opportunityId — never presents over as open", async () => {
    const { matches, rejected } = await validateAgentAssessments(
      [{ opportunityId: "past-1", why: ["still open right?"] }],
      { now: NOW, source: source([live, past]) },
    );
    expect(matches).toHaveLength(0);
    expect(rejected[0]?.reason).toContain("closed or past");
  });

  it("is idempotent — duplicate opportunityIds collapse to one match", async () => {
    const { matches } = await validateAgentAssessments(
      [
        { opportunityId: "live-1", why: ["first"] },
        { opportunityId: "live-1", why: ["second"] },
      ],
      { now: NOW, source: source([live]) },
    );
    expect(matches).toHaveLength(1);
    expect(matches[0]?.fit.reasons).toContain("first");
  });

  it("orders strong before partial before stretch", async () => {
    const a = opp({ id: "a", status: "open-2026", deadline: "2026-12-01" });
    const b = opp({ id: "b", status: "open-2026", deadline: "2026-12-01" });
    const c = opp({ id: "c", status: "open-2026", deadline: "2026-12-01" });
    const { matches } = await validateAgentAssessments(
      [
        { opportunityId: "a", why: ["x"], fit: "stretch" },
        { opportunityId: "b", why: ["x"], fit: "strong" },
        { opportunityId: "c", why: ["x"], fit: "partial" },
      ],
      { now: NOW, source: source([a, b, c]) },
    );
    expect(matches.map((m) => m.opportunity.id)).toEqual(["b", "c", "a"]);
  });
});
