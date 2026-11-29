import { describe, expect, it } from "vitest";

import {
  followWorkProjectPrivacy,
  privacyOfLevel,
  setGridChoice,
  type GridChoiceDependencies,
} from "./gridChoice";
import { importedProjectSchema } from "./github";
import type { ImportState, ProjectChoice } from "./model";

const repo = importedProjectSchema.parse({
  fullName: "me/app",
  name: "app",
  owner: "me",
  ownerIsOrg: false,
  private: false,
  description: null,
  topics: [],
  languages: [],
  liveUrl: null,
  liveUrlSource: null,
  liveStatus: null,
  lastDeploy: null,
  pushedAt: "2026-11-23T12:00:00Z",
  commits30d: 1,
  commitsCapped: false,
  agentCommits30d: 0,
  activeDays30d: 1,
  people: ["me"],
  agents: [],
  stage: "building",
  findings: [],
});

/** One person's Grid and Work Project, in memory, writing in the order it is told to. */
function world(
  privacy: "public" | "link" | "private" | "encrypted" = "private",
) {
  const log: string[] = [];
  const state: ImportState = {
    login: "me",
    importedAt: "2026-11-23T12:00:00Z",
    source: "oauth",
    projects: [repo],
    choices: {},
    workProjectIds: { "me/app": "w1" },
  };
  const project = { privacy };
  const deps: GridChoiceDependencies = {
    readState: async () => state,
    listProjects: async () => [],
    readProject: async () => ({ id: "w1" }),
    createProject: async () => ({ id: "w1" }),
    tie: async (_uid, _grid, id) => id,
    setChoice: async (_uid, _repo, choice: ProjectChoice) => {
      log.push(`choice ${choice.sharing ?? "kept"}`);
      state.choices["me/app"] = { ...state.choices["me/app"], ...choice };
    },
    readPrivacy: async () => project.privacy,
    update: async (_uid, _id, change) => {
      log.push(`project ${change.privacy ?? "kept"}`);
      if (change.privacy) {
        project.privacy = change.privacy;
      }
    },
    visibilityChanged: async () => {
      log.push("visibility");
    },
  };
  return { deps, log, project, state };
}

const level = (sharing: "public" | "link" | "team" | "private") => ({
  show: true,
  sharing,
  public: sharing === "public",
});

describe("a Grid level is the Work Project's privacy", () => {
  it("maps every level, with team private to anyone who is not on the team", () => {
    expect(
      (["public", "link", "team", "private"] as const).map(privacyOfLevel),
    ).toEqual(["public", "link", "private", "private"]);
  });

  it("opens up by storing the choice first, so the Project is never wider than the Grid says", async () => {
    const { deps, log, project } = world("private");
    await setGridChoice("u1", "me/app", level("public"), deps);
    expect(log).toEqual(["choice public", "project public", "visibility"]);
    expect(project.privacy).toBe("public");
  });

  it("lets go by narrowing the Project first, so a failure leaves it more private than the Grid says", async () => {
    const { deps, log, project } = world("public");
    await setGridChoice("u1", "me/app", level("private"), deps);
    expect(log).toEqual(["project private", "choice private", "visibility"]);
    expect(project.privacy).toBe("private");
  });

  it("leaves an encrypted Project encrypted, and says nothing changed", async () => {
    const { deps, log } = world("encrypted");
    const result = await setGridChoice("u1", "me/app", level("team"), deps);
    expect(log).toEqual(["choice team"]);
    expect(result).toEqual({ workProjectId: "w1", privacy: "encrypted" });
  });

  it("follows a Project changed directly, keeping a team level while it stays private", async () => {
    const { deps, state } = world("private");
    state.choices["me/app"] = level("team");
    await followWorkProjectPrivacy("u1", "w1", "private", deps);
    expect(state.choices["me/app"]).toMatchObject({ sharing: "team" });
    await followWorkProjectPrivacy("u1", "w1", "public", deps);
    expect(state.choices["me/app"]).toMatchObject({
      sharing: "public",
      public: true,
    });
    await followWorkProjectPrivacy("u1", "w1", "encrypted", deps);
    expect(state.choices["me/app"]).toMatchObject({
      sharing: "private",
      public: false,
    });
  });
});
