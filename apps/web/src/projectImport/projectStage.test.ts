import { describe, expect, it } from "vitest";

import type { ImportedProject } from "./github";
import type { ImportState } from "./model";
import { publicStageFor } from "./projectStage";

const NOW = Date.parse("2026-11-23T12:00:00Z");
const recent = new Date(NOW - 2 * 86_400_000).toISOString();

function repo(
  fullName: string,
  extra: Partial<ImportedProject> = {},
): ImportedProject {
  const [owner = "", name = ""] = fullName.split("/");
  return {
    fullName,
    name,
    owner,
    ownerIsOrg: false,
    private: false,
    description: null,
    topics: [],
    languages: [],
    liveUrl: null,
    liveUrlSource: null,
    liveStatus: null,
    lastDeploy: null,
    deployHistory: [],
    iconUrl: null,
    pictureUrl: null,
    lastCommit: { at: recent, message: "ship", sha: "abc", author: "maker" },
    pushedAt: recent,
    commits30d: 4,
    commitsCapped: false,
    agentCommits30d: 0,
    activeDays30d: 2,
    people: [],
    agents: [],
    stage: "building",
    findings: [],
    ...extra,
  };
}

function state(
  projects: ImportedProject[],
  choices: ImportState["choices"],
): ImportState {
  return {
    login: "maker",
    importedAt: recent,
    source: "oauth",
    projects,
    choices,
    linked: [],
  };
}

describe("publicStageFor", () => {
  const grid = state(
    [
      repo("maker/shop", {
        liveUrl: "https://shop.example.com",
        liveStatus: 200,
      }),
      repo("maker/secret"),
    ],
    {
      "maker/shop": { show: true, public: true },
      "maker/secret": { show: true, public: false },
    },
  );

  it("reads the Grid's Stage for the repository a Project names", () => {
    const read = publicStageFor(
      { githubRepoUrl: "https://github.com/Maker/Shop" },
      grid,
      NOW,
    );
    expect(read?.stage).toBe("live");
    expect(read?.word).toBe("Live");
  });

  it("falls back to the evidence binding", () => {
    expect(
      publicStageFor(
        { evidenceBindings: { githubRepo: "maker/shop" } },
        grid,
        NOW,
      )?.stage,
    ).toBe("live");
  });

  it("shows nothing for a repository the owner kept private", () => {
    expect(
      publicStageFor(
        { githubRepoUrl: "https://github.com/maker/secret" },
        grid,
        NOW,
      ),
    ).toBeNull();
  });

  it("shows nothing without a repository or a Grid", () => {
    expect(publicStageFor({}, grid, NOW)).toBeNull();
    expect(
      publicStageFor(
        { githubRepoUrl: "https://github.com/maker/shop" },
        null,
        NOW,
      ),
    ).toBeNull();
  });
});
