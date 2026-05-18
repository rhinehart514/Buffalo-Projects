import { describe, expect, it } from "vitest";

import {
  filterStatusOf,
  projectStatusPill,
  proofReadinessOf,
  visibilityBadge,
} from "../projects-proof-triage";

import type { Project } from "@/types/accelerator";

function project(overrides: Partial<Project> = {}): Project {
  return {
    id: "project-1",
    builderId: "builder-1",
    title: "Project Scheduler",
    description: "A scheduler that helps volunteer coordinators fill shifts.",
    privacy: "public",
    order: 0,
    createdAt: new Date("2026-05-01T00:00:00Z"),
    lastActiveAt: new Date("2026-05-10T00:00:00Z"),
    ...overrides,
  };
}

describe("projects density triage", () => {
  it("marks complete public projects as ready to send", () => {
    const readiness = proofReadinessOf(
      project({
        projectUrl: "https://example.com",
        proofStatements: ["I shipped a usable workflow people can inspect."],
        builderRole: "Builder",
      }),
    );

    expect(readiness).toMatchObject({
      status: "shipped",
      score: 100,
      label: "Ready to send",
      variant: "success",
      missing: [],
    });
    expect(filterStatusOf(project({ projectUrl: "https://example.com" }))).toBe(
      "active",
    );
  });

  it("keeps private complete projects in drafts until they are shareable", () => {
    const readiness = proofReadinessOf(
      project({
        privacy: "private",
        projectUrl: "https://example.com",
        proofStatements: ["I shipped a usable workflow people can inspect."],
        builderRole: "Builder",
      }),
    );

    expect(readiness).toMatchObject({
      status: "archived",
      score: 80,
      label: "Draft",
      variant: "secondary",
      missing: ["shareable link"],
    });
    expect(projectStatusPill(readiness.status)).toEqual({
      status: "archived",
      label: "Draft",
    });
    expect(visibilityBadge(project({ privacy: "private" }))).toEqual({
      label: "Private draft",
      variant: "secondary",
    });
  });

  it("surfaces missing evidence for shareable but weak projects", () => {
    const readiness = proofReadinessOf(
      project({
        description: "",
        projectUrl: undefined,
        githubRepoUrl: undefined,
        proofStatements: [],
        builderRole: "",
        primarySkills: [],
      }),
    );

    expect(readiness).toMatchObject({
      status: "active",
      score: 20,
      label: "Needs evidence",
      variant: "destructive",
    });
    expect(readiness.missing).toEqual([
      "summary",
      "evidence",
      "project claim",
      "role or skills",
    ]);
    expect(readiness.nextAction).toBe("Add a one-sentence summary.");
    expect(readiness.densityReport.gaps).toContain(
      "Add a specific summary of what was built and why it matters.",
    );
  });

  it("labels link-only projects separately from public projects", () => {
    expect(visibilityBadge(project({ privacy: "link" }))).toEqual({
      label: "Link-only",
      variant: "info",
    });
  });

  it("adds domain-smart missing checks for template-backed projects", () => {
    const readiness = proofReadinessOf(
      project({
        category: "research",
        description: "A campus study about dorm energy habits.",
        projectUrl: undefined,
        githubRepoUrl: undefined,
        proofStatements: ["I explored sustainability habits on campus."],
        builderRole: "Researcher",
      }),
    );

    expect(readiness.missing).toContain("method and findings");
    expect(readiness.nextAction).toBe(
      "Attach a repo, live URL, screenshot, or source link.",
    );
  });
});
