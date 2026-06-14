import { describe, expect, it } from "vitest";

import {
  deriveRoutingReadiness,
  matchIsStrong,
  matchQualifies,
  qualifyingMatches,
} from "@/lib/readiness";
import type { Match } from "@/lib/targets";
import type { Builder, Project, WorkEntry } from "@/types/domain";

const NOW = new Date("2026-06-14T12:00:00.000Z");

type ReadinessBuilder = Pick<Builder, "track" | "gradYear"> & {
  tags?: string[];
};

function builder(overrides: Partial<ReadinessBuilder> = {}): ReadinessBuilder {
  return { track: "builder", tags: [], ...overrides };
}

function project(skills: string[]): Pick<Project, "primarySkills"> {
  return { primarySkills: skills };
}

function entryOn(iso: string): Pick<WorkEntry, "occurredAt" | "createdAt"> {
  const d = new Date(iso);
  return { occurredAt: d, createdAt: d };
}

// Two distinct days of real activity = "live".
const liveActivity = [
  entryOn("2026-06-10T09:00:00.000Z"),
  entryOn("2026-06-12T09:00:00.000Z"),
];

describe("deriveRoutingReadiness", () => {
  it("unlocks when the record has matchable signal AND has been live a few days", () => {
    const result = deriveRoutingReadiness(
      {
        builder: builder(),
        projects: [project(["software", "react"])],
        workEntries: liveActivity,
      },
      NOW,
    );
    expect(result.unlocked).toBe(true);
    expect(result.reason).toMatch(/routing/i);
  });

  it("stays locked with no matchable signal, even if the record is live", () => {
    const result = deriveRoutingReadiness(
      {
        builder: builder({ tags: [] }),
        projects: [project([])],
        workEntries: liveActivity,
      },
      NOW,
    );
    expect(result.unlocked).toBe(false);
    // Nudges toward showing what they work in — not an apology, not a meter.
    expect(result.reason).toMatch(/what you work in/i);
    expect(result.reason).not.toMatch(/%|percent|\bof\b \d/i);
  });

  it("accepts builder tags as matchable signal when projects have no skills", () => {
    const result = deriveRoutingReadiness(
      {
        builder: builder({ tags: ["civic"] }),
        projects: [project([])],
        workEntries: liveActivity,
      },
      NOW,
    );
    expect(result.unlocked).toBe(true);
  });

  it("stays locked on a one-shot dump (all activity on a single day)", () => {
    const result = deriveRoutingReadiness(
      {
        builder: builder(),
        projects: [project(["software"])],
        workEntries: [
          entryOn("2026-06-12T09:00:00.000Z"),
          entryOn("2026-06-12T11:00:00.000Z"),
          entryOn("2026-06-12T18:00:00.000Z"),
        ],
      },
      NOW,
    );
    expect(result.unlocked).toBe(false);
    expect(result.reason).toMatch(/live for a few days/i);
  });

  it("stays locked with no activity at all", () => {
    const result = deriveRoutingReadiness(
      {
        builder: builder(),
        projects: [project(["software"])],
        workEntries: [],
      },
      NOW,
    );
    expect(result.unlocked).toBe(false);
  });

  it("ignores future-dated entries when reading liveness (cannot prove past use)", () => {
    const result = deriveRoutingReadiness(
      {
        builder: builder(),
        projects: [project(["software"])],
        workEntries: [
          entryOn("2026-06-12T09:00:00.000Z"),
          entryOn("2026-07-01T09:00:00.000Z"), // future vs NOW
        ],
      },
      NOW,
    );
    // Only one valid distinct day → not yet live.
    expect(result.unlocked).toBe(false);
  });

  it("never surfaces a percentage, count, or streak in the reason", () => {
    const locked = deriveRoutingReadiness(
      { builder: builder(), projects: [project([])], workEntries: [] },
      NOW,
    );
    const unlocked = deriveRoutingReadiness(
      {
        builder: builder(),
        projects: [project(["software"])],
        workEntries: liveActivity,
      },
      NOW,
    );
    for (const r of [locked.reason, unlocked.reason]) {
      expect(r).not.toMatch(/\d+\s*%/);
      expect(r).not.toMatch(/\d+\s+of\s+\d+/i);
      expect(r).not.toMatch(/streak|points|progress/i);
    }
  });
});

// ── Match qualification (scarcity gate) ─────────────────────────────────────

function match(fit: Partial<Match["fit"]>): Match {
  return {
    opportunity: {
      id: "opp-1",
      title: "Test Grant",
      org: "Test Org",
      type: "grant",
      deadline: null,
      lastVerified: null,
      url: "https://example.com",
    },
    fit: { reasons: [], met: [], unmet: [], ...fit },
  };
}

describe("matchQualifies", () => {
  it("qualifies when nothing is unmet and there is a positive reason", () => {
    expect(
      matchQualifies(
        match({ reasons: ["matches your react work"], unmet: [] }),
      ),
    ).toBe(true);
  });

  it("does not qualify when a target criterion is unmet", () => {
    expect(
      matchQualifies(
        match({ reasons: ["local to Buffalo"], unmet: ["asks for students"] }),
      ),
    ).toBe(false);
  });

  it("does not qualify with no positive reason (no real overlap)", () => {
    expect(matchQualifies(match({ reasons: [], unmet: [] }))).toBe(false);
  });
});

describe("matchIsStrong", () => {
  it("is strong when it qualifies AND meets a stated criterion", () => {
    expect(
      matchIsStrong(
        match({
          reasons: ["matches your react work"],
          met: ["works in react"],
          unmet: [],
        }),
      ),
    ).toBe(true);
  });

  it("is not strong when it qualifies but meets nothing concrete", () => {
    expect(
      matchIsStrong(match({ reasons: ["coming up"], met: [], unmet: [] })),
    ).toBe(false);
  });

  it("is not strong when it does not qualify", () => {
    expect(
      matchIsStrong(
        match({
          reasons: ["local to Buffalo"],
          met: ["based in Buffalo / WNY"],
          unmet: ["this round is over"],
        }),
      ),
    ).toBe(false);
  });
});

describe("qualifyingMatches", () => {
  it("keeps only qualifying matches and preserves order", () => {
    const a = match({ reasons: ["a"], unmet: [] });
    const b = match({ reasons: ["b"], unmet: ["asks for students"] });
    const c = match({ reasons: ["c"], unmet: [] });
    expect(qualifyingMatches([a, b, c])).toEqual([a, c]);
  });
});
