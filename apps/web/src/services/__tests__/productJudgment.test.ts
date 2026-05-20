import { describe, expect, it } from "vitest";

import { computeProductJudgment } from "@/services/productJudgment";
import type {
  Builder,
  Milestone,
  Project,
  Vouch,
  WorkEntry,
} from "@/types/accelerator";

const now = new Date("2026-05-01T12:00:00.000Z");

function builder(overrides: Partial<Builder> = {}): Builder {
  return {
    uid: "builder-1",
    name: "Avery Builder",
    handle: "avery",
    email: "avery@example.com",
    track: "builder",
    role: "builder",
    mode: "solo",
    tags: [],
    privacy: "public",
    createdAt: now,
    lastActiveAt: now,
    ...overrides,
  };
}

function project(overrides: Partial<Project> = {}): Project {
  return {
    id: "project-1",
    builderId: "builder-1",
    title: "Neighborhood pantry map",
    description: "A working map that helps residents find nearby pantry hours.",
    privacy: "public",
    order: 0,
    createdAt: now,
    lastActiveAt: now,
    ...overrides,
  };
}

function milestone(overrides: Partial<Milestone> = {}): Milestone {
  return {
    id: "milestone-1",
    builderId: "builder-1",
    shipped: "Shipped a first working version and tested the intake flow.",
    learned: "People needed hours and transit info more than categories.",
    next: "Add SMS updates for pantry closures.",
    comments: [],
    createdAt: now,
    publishedAt: now,
    ...overrides,
  };
}

function vouch(overrides: Partial<Vouch> = {}): Vouch {
  return {
    id: "vouch-1",
    builderId: "builder-1",
    token: "token-1",
    authorName: "Casey",
    authorRole: "Community partner",
    text: "I used the prototype with families and it saved time.",
    relationship: "Pilot partner",
    contribution: "Built the map and intake flow",
    outcome: "Helped families find open pantry windows",
    createdAt: now,
    completedAt: now,
    ...overrides,
  };
}

function workEntry(overrides: Partial<WorkEntry> = {}): WorkEntry {
  return {
    id: "entry-1",
    builderId: "builder-1",
    source: "github_commit",
    title: "First paid order",
    visibility: "public",
    dateKey: "2026-04-30",
    occurredAt: new Date("2026-04-30T12:00:00.000Z"),
    createdAt: now,
    ...overrides,
  };
}

describe("computeProductJudgment", () => {
  it("keeps no-product builders at intent stage", () => {
    const judgment = computeProductJudgment({
      builder: builder(),
      projects: [],
      milestones: [],
      vouches: [],
      workEntries: [],
      now,
    });

    expect(judgment.hasProduct).toBe(false);
    expect(judgment.stage).toBe(0);
    expect(judgment.stageName).toBe("intent");
    expect(judgment.confidence).toBe("self_reported");
  });

  it("treats an inspectable artifact as hasProduct", () => {
    const judgment = computeProductJudgment({
      builder: builder(),
      projects: [project({ projectUrl: "https://example.com/demo" })],
      milestones: [],
      vouches: [],
      workEntries: [],
      now,
    });

    expect(judgment.hasProduct).toBe(true);
    expect(judgment.stage).toBe(1);
    expect(judgment.stageName).toBe("artifact");
    expect(judgment.signals.artifact).toBe(1);
  });

  it("promotes third-party use to usage with third-party confidence", () => {
    const judgment = computeProductJudgment({
      builder: builder(),
      projects: [project({ projectUrl: "https://example.com/demo" })],
      milestones: [milestone()],
      vouches: [vouch()],
      workEntries: [],
      now,
    });

    expect(judgment.stage).toBeGreaterThanOrEqual(2);
    expect(judgment.confidence).toBe("third_party");
    expect(judgment.signals.userProof).toBeGreaterThan(0);
  });

  it("uses external market metrics as verified traction evidence", () => {
    const judgment = computeProductJudgment({
      builder: builder(),
      projects: [project({ projectUrl: "https://example.com/demo" })],
      milestones: [
        milestone({
          metric: { label: "monthly_revenue", value: 420, unit: "usd" },
          source: "manual",
        }),
      ],
      vouches: [vouch()],
      workEntries: [workEntry()],
      metrics: [{ label: "monthly_revenue", value: 420, source: "manual" }],
      now,
    });

    expect(judgment.stage).toBeGreaterThanOrEqual(3);
    expect(judgment.confidence).toBe("verified");
    expect(judgment.evidence).toContain("metric or market-facing signal");
  });

  it("recognizes leverage when useful work creates opportunity for others", () => {
    const judgment = computeProductJudgment({
      builder: builder({ openTo: ["collab"] }),
      projects: [project({ projectUrl: "https://example.com/demo" })],
      milestones: [milestone()],
      vouches: [vouch(), vouch({ id: "vouch-2" })],
      workEntries: [workEntry()],
      now,
    });

    expect(judgment.stage).toBe(5);
    expect(judgment.stageName).toBe("leverage");
  });
});
