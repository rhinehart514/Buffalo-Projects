import { describe, expect, it } from "vitest";

import { importedProjectSchema, type ImportedProject } from "./github";
import type { ImportState } from "./model";
import { namedProject } from "./named";
import {
  ensureShownWorkProjects,
  ensureWorkProject,
  reservedWorkProjectId,
  tieNewWorkProject,
  workProjectNamed,
  type WorkProjectDependencies,
} from "./workProject";

import type { CreateProjectInput } from "@/projects/service";

const repo: ImportedProject = importedProjectSchema.parse({
  fullName: "me/puckapi",
  name: "puckapi",
  owner: "me",
  ownerIsOrg: false,
  private: false,
  description: "Hockey stats",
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
const idea = namedProject(
  { name: "Mural for the East Side", line: "A wall on Broadway" },
  new Date("2026-11-24T12:00:00Z"),
);

function stateWith(extra: Partial<ImportState> = {}): ImportState {
  return {
    login: "me",
    importedAt: "2026-11-23T12:00:00Z",
    source: "oauth",
    projects: [repo],
    linked: [idea],
    choices: {},
    workProjectIds: {},
    ...extra,
  };
}

/** Storage in memory: what the person has, and what was written. */
function fake(
  state: ImportState | null,
  projects: { id: string; githubRepoUrl?: string }[] = [],
) {
  const made: { input: CreateProjectInput; id: string }[] = [];
  const tied: Record<string, string> = {};
  const deps: WorkProjectDependencies = {
    readState: async () => state,
    listProjects: async () => projects,
    readProject: async (_uid, id) =>
      [...projects, ...made].find((project) => project.id === id) ?? null,
    createProject: async (_uid, input, id) => {
      made.push({ input, id });
      return { id };
    },
    tie: async (_uid, gridId, id) => {
      tied[gridId] ??= id;
      return tied[gridId] ?? id;
    },
  };
  return { deps, made, tied };
}

describe("ensureWorkProject", () => {
  it("makes a private Work Project for an Idea, in the person's own words", async () => {
    const { deps, made, tied } = fake(stateWith());
    const id = await ensureWorkProject("u1", idea.fullName, deps);
    expect(id).toBe(reservedWorkProjectId("u1", idea.fullName));
    expect(made).toEqual([
      {
        id,
        input: {
          title: "Mural for the East Side",
          description: "A wall on Broadway",
          privacy: "private",
        },
      },
    ]);
    expect(tied).toEqual({ [idea.fullName]: id });
  });

  it("prefers the owner's own title and line over what was read", async () => {
    const { deps, made } = fake(
      stateWith({
        choices: {
          [idea.fullName]: {
            show: true,
            title: "East Side wall",
            description: "Painting it in June",
          },
        },
      }),
    );
    await ensureWorkProject("u1", idea.fullName, deps);
    expect(made[0]?.input).toMatchObject({
      title: "East Side wall",
      description: "Painting it in June",
    });
  });

  it("ties a repository to the Work Project that already names it, once", async () => {
    const { deps, made, tied } = fake(stateWith(), [
      { id: "w9", githubRepoUrl: "https://github.com/Me/PuckAPI" },
    ]);
    expect(await ensureWorkProject("u1", "me/puckapi", deps)).toBe("w9");
    expect(made).toEqual([]);
    expect(tied).toEqual({ "me/puckapi": "w9" });
  });

  it("makes one for a repository nothing names, naming it only when it is public", async () => {
    const open = fake(stateWith());
    await ensureWorkProject("u1", "me/puckapi", open.deps);
    expect(open.made[0]?.input.githubRepoUrl).toBe(
      "https://github.com/me/puckapi",
    );
    const closed = fake(stateWith({ projects: [{ ...repo, private: true }] }));
    await ensureWorkProject("u1", "me/puckapi", closed.deps);
    expect(closed.made[0]?.input.githubRepoUrl).toBeUndefined();
  });

  it("keeps the id it stored and writes nothing more", async () => {
    const { deps, made, tied } = fake(
      stateWith({ workProjectIds: { "me/puckapi": "w1" } }),
      [{ id: "w1" }],
    );
    expect(await ensureWorkProject("u1", "me/puckapi", deps)).toBe("w1");
    expect(made).toEqual([]);
    expect(tied).toEqual({});
  });

  it("makes the Work Project again when the stored one was deleted", async () => {
    const { deps, made } = fake(
      stateWith({ workProjectIds: { [idea.fullName]: "gone" } }),
    );
    const id = await ensureWorkProject("u1", idea.fullName, deps);
    expect(id).toBe(reservedWorkProjectId("u1", idea.fullName));
    expect(made).toHaveLength(1);
  });

  it("is nothing for an entry the person doesn't have", async () => {
    const { deps, made } = fake(stateWith());
    expect(await ensureWorkProject("u1", "me/other", deps)).toBeNull();
    expect(await ensureWorkProject("u1", "me/puckapi", fake(null).deps)).toBe(
      null,
    );
    expect(made).toEqual([]);
  });

  it("gives two people the same entry name two different records", () => {
    expect(reservedWorkProjectId("u1", "link/named-x")).not.toBe(
      reservedWorkProjectId("u2", "link/named-x"),
    );
    expect(reservedWorkProjectId("u1", "Me/App")).toBe(
      reservedWorkProjectId("u1", "me/app"),
    );
  });
});

describe("workProjectNamed", () => {
  it("turns an entry the owner's screens name into its Work Project", async () => {
    const { deps } = fake(stateWith(), [{ id: "w1" }]);
    expect(await workProjectNamed("u1", idea.fullName, deps)).toBe(
      reservedWorkProjectId("u1", idea.fullName),
    );
  });

  it("keeps a Work Project the person has, and refuses one they don't", async () => {
    const { deps } = fake(stateWith(), [{ id: "w1" }]);
    expect(await workProjectNamed("u1", "w1", deps)).toBe("w1");
    expect(await workProjectNamed("u1", "w2", deps)).toBeNull();
  });
});

describe("tieNewWorkProject", () => {
  it("ties a new Work Project to the Grid entry for the repository it names", async () => {
    const { deps, tied } = fake(stateWith());
    await tieNewWorkProject(
      "u1",
      { id: "w1", githubRepoUrl: "https://github.com/me/PuckAPI" },
      deps,
    );
    expect(tied).toEqual({ "me/puckapi": "w1" });
  });

  it("leaves an entry already tied to another Work Project alone", async () => {
    const { deps, tied } = fake(
      stateWith({ workProjectIds: { "me/puckapi": "w0" } }),
    );
    await tieNewWorkProject(
      "u1",
      { id: "w1", githubRepoUrl: "https://github.com/me/puckapi" },
      deps,
    );
    expect(tied).toEqual({});
  });

  it("does nothing for a Work Project with no repository", async () => {
    const { deps, tied } = fake(stateWith());
    await tieNewWorkProject("u1", { id: "w1" }, deps);
    expect(tied).toEqual({});
  });
});

describe("ensureShownWorkProjects", () => {
  it("makes the Work Project of every entry the Grid shows, and leaves a hidden one for when it is shown", async () => {
    const { deps, made, tied } = fake(
      stateWith({
        choices: {
          [repo.fullName]: { show: true },
          [idea.fullName]: { show: false },
        },
      }),
    );
    await ensureShownWorkProjects("u1", deps);
    expect(made.map((project) => project.input.title)).toEqual(["puckapi"]);
    expect(Object.keys(tied)).toEqual([repo.fullName]);
    // Run again with the repository tied: nothing more is made.
    const again = fake(
      stateWith({
        choices: { [repo.fullName]: { show: true } },
        workProjectIds: { [repo.fullName]: "w1" },
      }),
      [{ id: "w1" }],
    );
    await ensureShownWorkProjects("u1", {
      ...again.deps,
      readState: async () =>
        stateWith({
          choices: {
            [repo.fullName]: { show: true },
            [idea.fullName]: { show: false },
          },
          workProjectIds: { [repo.fullName]: "w1" },
        }),
    });
    expect(again.made).toEqual([]);
  });

  it("goes on past an entry whose Work Project can't be made", async () => {
    const { deps, tied } = fake(
      stateWith({
        choices: {
          [repo.fullName]: { show: true },
          [idea.fullName]: { show: true },
        },
      }),
    );
    let first = true;
    await ensureShownWorkProjects("u1", {
      ...deps,
      createProject: async (uid, input, id) => {
        if (first) {
          first = false;
          throw new Error("limit");
        }
        return deps.createProject(uid, input, id);
      },
    });
    expect(Object.keys(tied)).toEqual([idea.fullName]);
  });
});
