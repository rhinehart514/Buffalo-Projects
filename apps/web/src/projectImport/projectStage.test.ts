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
  const grid: ImportState = {
    ...state(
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
        "link/mural": { show: true, public: true },
      },
    ),
    linked: [repo("link/mural", { owner: "link" })],
    workProjectIds: {
      "maker/shop": "wp-shop",
      "maker/secret": "wp-secret",
      "link/mural": "wp-mural",
    },
  };

  it("reads the Grid's Stage for the repository the Project is tied to", () => {
    const read = publicStageFor({ id: "wp-shop" }, grid, NOW);
    expect(read?.stage).toBe("live");
    expect(read?.word).toBe("Live");
  });

  it("shows nothing for a repository the owner kept private", () => {
    expect(publicStageFor({ id: "wp-secret" }, grid, NOW)).toBeNull();
  });

  it("shows nothing for a thing added by address or by name", () => {
    expect(publicStageFor({ id: "wp-mural" }, grid, NOW)).toBeNull();
  });

  it("does not read a Stage from a repository name the Project only resembles", () => {
    expect(publicStageFor({ id: "maker-shop" }, grid, NOW)).toBeNull();
  });

  it("shows nothing without a Grid", () => {
    expect(publicStageFor({ id: "wp-shop" }, null, NOW)).toBeNull();
  });
});
