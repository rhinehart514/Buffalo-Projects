import { describe, expect, it } from "vitest";

import {
  migrateProjectIdentity,
  type IdentityMigrationDependencies,
} from "./identityMigration";
import { importedProjectSchema } from "./github";
import type { ImportState } from "./model";
import { namedProject } from "./named";
import { reservedWorkProjectId } from "./workProject";

const repo = importedProjectSchema.parse({
  fullName: "me/puckapi",
  name: "puckapi",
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
const idea = namedProject({ name: "Mural" }, new Date("2026-11-24T12:00:00Z"));

function world() {
  const state: ImportState = {
    login: "me",
    importedAt: "2026-11-23T12:00:00Z",
    source: "oauth",
    projects: [repo],
    linked: [idea],
    choices: {},
    workProjectIds: {},
  };
  const projects = [
    { id: "w9", githubRepoUrl: "https://github.com/me/puckapi" },
  ];
  const exchanges = [
    { id: "e1", projectId: "me/puckapi" },
    { id: "e2", projectId: idea.fullName },
    { id: "e3", projectId: "w9" },
    { id: "e4", projectId: "me/deleted" },
  ];
  const written = {
    made: Array.of<string>(),
    tied: Object.fromEntries<string>([]),
    retargeted: Object.fromEntries<string>([]),
  };
  const deps: IdentityMigrationDependencies = {
    readState: async () => state,
    listProjects: async () => projects,
    readProject: async (_uid, id) =>
      projects.find((project) => project.id === id) ??
      (written.made.includes(id) ? { id } : null),
    createProject: async (_uid, _input, id) => {
      written.made.push(id);
      return { id };
    },
    tie: async (_uid, gridId, id) => {
      written.tied[gridId] ??= id;
      return written.tied[gridId] ?? id;
    },
    exchangeProjects: async () => exchanges,
    retarget: async (_uid, id, projectId) => {
      written.retargeted[id] = projectId;
    },
  };
  return { deps, written };
}

describe("migrateProjectIdentity", () => {
  const ideaId = reservedWorkProjectId("u1", idea.fullName);

  it("says what it would do and writes nothing without apply", async () => {
    const { deps, written } = world();
    const report = await migrateProjectIdentity("u1", false, deps);
    expect(report.entries).toEqual([
      {
        gridId: "me/puckapi",
        workProjectId: "w9",
        did: "tied to the Work Project that names it",
      },
      { gridId: idea.fullName, workProjectId: ideaId, did: "made one" },
    ]);
    expect(report.exchanges.map(({ id, to }) => [id, to])).toEqual([
      ["e1", "w9"],
      ["e2", ideaId],
    ]);
    expect(report.unresolved).toEqual([{ id: "e4", projectId: "me/deleted" }]);
    expect(written).toEqual({ made: [], tied: {}, retargeted: {} });
  });

  it("ties the entries and points the Exchanges at them with apply", async () => {
    const { deps, written } = world();
    await migrateProjectIdentity("u1", true, deps);
    expect(written.tied).toEqual({
      "me/puckapi": "w9",
      [idea.fullName]: ideaId,
    });
    expect(written.made).toEqual([ideaId]);
    expect(written.retargeted).toEqual({ e1: "w9", e2: ideaId });
  });

  it("changes nothing on a second run", async () => {
    const { deps, written } = world();
    await migrateProjectIdentity("u1", true, deps);
    const state = await deps.readState();
    const tied = written.tied;
    const second = world();
    const again = await migrateProjectIdentity("u1", true, {
      ...second.deps,
      readProject: async (_uid, id) => ({ id }),
      readState: async () => ({ ...state, workProjectIds: tied }),
      exchangeProjects: async () => [
        { id: "e1", projectId: "w9" },
        { id: "e2", projectId: ideaId },
      ],
    });
    expect(again.entries.map((entry) => entry.did)).toEqual(["kept", "kept"]);
    expect(again.exchanges).toEqual([]);
    expect(second.written.retargeted).toEqual({});
    expect(second.written.tied).toEqual({});
  });
});
