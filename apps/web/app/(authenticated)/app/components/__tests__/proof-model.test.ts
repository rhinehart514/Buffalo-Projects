import { describe, expect, it } from "vitest";

import { deriveProofStatements, deriveReadiness } from "../proof-model";
import type { Milestone, Project, Vouch, WorkEntry } from "@/types/accelerator";

const emptyMilestones: Milestone[] = [];
const emptyEntries: WorkEntry[] = [];
const emptyVouches: Vouch[] = [];

function project(overrides: Partial<Project> = {}): Project {
  return {
    id: "project-1",
    builderId: "builder-1",
    title: "Signal Board",
    description:
      "Turns scattered project updates into dense project pages reviewers can scan and inspect.",
    privacy: "link",
    order: 0,
    createdAt: new Date("2026-05-16T12:00:00.000Z"),
    lastActiveAt: new Date("2026-05-16T12:00:00.000Z"),
    ...overrides,
  } as Project;
}

describe("project density model", () => {
  it("counts supporting links as inspectable density evidence", () => {
    const readiness = deriveReadiness({
      project: project({
        projectUrl: undefined,
        githubRepoUrl: undefined,
        evidenceBindings: {
          customUrls: ["https://docs.example.com/signal-board-notes", "  "],
        },
      }),
      milestones: emptyMilestones,
      entries: emptyEntries,
      vouches: emptyVouches,
    });

    const evidence = readiness.find((item) => item.label === "Evidence");

    expect(evidence?.level).toBe("Strong");
    expect(evidence?.evidence).toContain("1 supporting link");
    expect(evidence?.nextAction).toBe(
      "Add a second evidence item so the page is not dependent on one link.",
    );
  });

  it("derives a project statement from supporting artifacts", () => {
    const statements = deriveProofStatements({
      project: project({
        evidenceBindings: {
          customUrls: ["https://figma.example.com/prototype"],
        },
      }),
      milestones: emptyMilestones,
      entries: emptyEntries,
      vouches: emptyVouches,
    });

    expect(statements).toContain(
      "Attached supporting artifacts so reviewers can inspect the surrounding work.",
    );
  });

  it("adds domain-specific diagnostics when a project has a template category", () => {
    const readiness = deriveReadiness({
      project: project({
        category: "design",
        description:
          "A redesign of a student club signup flow with clearer screens.",
        proofStatements: [],
        evidenceBindings: {
          customUrls: ["https://figma.com/file/clubjoin-prototype"],
        },
      }),
      milestones: emptyMilestones,
      entries: emptyEntries,
      vouches: emptyVouches,
    });

    expect(readiness).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          label: "Design process",
          level: "Strong",
          evidence: expect.arrayContaining(["Design artifact linked"]),
        }),
      ]),
    );
  });
});
