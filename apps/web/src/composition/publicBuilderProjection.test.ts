import { describe, expect, it } from "vitest";

import { toPublicClientProject } from "@/composition/publicBuilderProjection";
import type { Project } from "@/domain/projectContract";
import type { ImportedProject } from "@/projectImport/github";
import type { ImportState } from "@/projectImport/model";

const NOW = Date.parse("2026-11-23T12:00:00Z");
const recent = new Date(NOW - 86_400_000).toISOString();

const project: Project = {
  id: "project-1",
  builderId: "builder-1",
  title: "RideMatch",
  description: "Real-time ride matching.",
  privacy: "public",
  githubRepoUrl: "https://github.com/jordan/ride-match",
  order: 0,
  // A stage someone typed. It must never reach a public read.
  stage: "scaling",
  createdAt: new Date(NOW),
  lastActiveAt: new Date(NOW),
};

const grid: ImportState = {
  login: "jordan",
  importedAt: recent,
  source: "oauth",
  choices: { "jordan/ride-match": { show: true, public: true } },
  workProjectIds: { "jordan/ride-match": "project-1" },
  linked: [],
  projects: [
    {
      fullName: "jordan/ride-match",
      name: "ride-match",
      owner: "jordan",
      ownerIsOrg: false,
      private: false,
      description: null,
      topics: [],
      languages: [],
      liveUrl: "https://ride.example",
      liveUrlSource: "homepage",
      liveStatus: 200,
      lastDeploy: null,
      deployHistory: [],
      iconUrl: null,
      pictureUrl: null,
      lastCommit: null,
      pushedAt: recent,
      commits30d: 3,
      commitsCapped: false,
      agentCommits30d: 0,
      activeDays30d: 2,
      people: [],
      agents: [],
      stage: "live",
      findings: [],
    } satisfies ImportedProject,
  ],
};

describe("toPublicClientProject Stage", () => {
  it("shows the Grid's Stage, never the typed one", () => {
    const shown = toPublicClientProject(project, grid, NOW);
    expect(shown.stage).toBe("live");
    expect(shown.stageWords).toBe("Live");
    expect(shown.stageQuiet).toBe(false);
  });

  it("shows no Stage without public Grid evidence", () => {
    const shown = toPublicClientProject(project, null, NOW);
    expect(shown.stage).toBeUndefined();
    expect(JSON.stringify(shown)).not.toContain("scaling");
  });
});
