import { describe, expect, it } from "vitest";

import type { ImportedProject } from "./github";
import type { ImportState, ProjectChoice } from "./model";
import { publicStageFor } from "./projectStage";

const NOW = Date.parse("2026-12-02T12:00:00Z");
const old = new Date(NOW - 90 * 86_400_000).toISOString();
const hourAgo = new Date(NOW - 3_600_000).toISOString();

const repo: ImportedProject = {
  fullName: "maker/shop",
  name: "shop",
  owner: "maker",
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
  lastCommit: { at: old, message: "ship", sha: "abc", author: "maker" },
  pushedAt: old,
  commits30d: 0,
  commitsCapped: false,
  agentCommits30d: 0,
  activeDays30d: 0,
  people: [],
  agents: [],
  stage: "building",
  findings: [],
};

function grid(choice: ProjectChoice): ImportState {
  return {
    login: "maker",
    importedAt: old,
    source: "oauth",
    projects: [repo],
    choices: { "maker/shop": choice },
    linked: [],
    workProjectIds: { "maker/shop": "wp-shop" },
  };
}

describe("a public Stage and the address the owner gave", () => {
  it("reads Live from the address, with when it last answered", () => {
    const read = publicStageFor(
      { id: "wp-shop" },
      grid({
        show: true,
        public: true,
        site: {
          url: "https://shop.example.com/",
          status: 200,
          checkedAt: hourAgo,
        },
      }),
      NOW,
    );
    expect(read?.line).toBe("Live · answered 1 h ago");
  });

  it("never counts a preview deploy's address", () => {
    const read = publicStageFor(
      { id: "wp-shop" },
      grid({
        show: true,
        public: true,
        site: {
          url: "https://shop-git-a1b2c3d4e-maker.vercel.app/",
          status: 200,
          checkedAt: hourAgo,
        },
      }),
      NOW,
    );
    expect(read?.stage).toBe("building");
  });

  it("reads Building from an address that stopped answering", () => {
    const read = publicStageFor(
      { id: "wp-shop" },
      grid({
        show: true,
        public: true,
        site: {
          url: "https://shop.example.com/",
          status: null,
          checkedAt: hourAgo,
        },
      }),
      NOW,
    );
    expect(read?.stage).toBe("building");
  });
});
