import { projectSchema, workEntrySchema } from "@buffalo/schema";
import { describe, expect, it } from "vitest";

import {
  listPublicBuilderDirectory,
  type PublicBuilderDirectoryDependencies,
} from "./publicBuilderDirectory";

import { toPublicClientProjects } from "@/composition/publicBuilderProjection";
import type { PublicBuilderRecordProjection } from "@/composition/publicBuilderReads";
import type { BuilderReadModel } from "@/domain/builderContract";
import type { Project } from "@/domain/projectContract";
import type { ImportedProject } from "@/projectImport/github";
import type { ImportState } from "@/projectImport/model";
import type { WorkEntry } from "@buffalo/schema";

function builder(
  uid: string,
  overrides: Partial<BuilderReadModel> = {},
): BuilderReadModel {
  // SAFETY: the directory reads only the identity fields set here.
  return {
    uid,
    handle: uid,
    name: `Builder ${uid}`,
    email: `${uid}@example.com`,
    track: "builder",
    mode: "solo",
    tags: ["ai"],
    privacy: "public",
    lastActiveAt: new Date("2026-10-01T00:00:00Z"),
    ...overrides,
  } as BuilderReadModel;
}

function project(
  id: string,
  builderId: string,
  privacy: "public" | "private" | "link",
): Project {
  return projectSchema.parse({
    id,
    builderId,
    slug: id,
    title: `Project ${id}`,
    privacy,
    createdAt: "2026-09-01T00:00:00Z",
    lastActiveAt: "2026-09-20T00:00:00Z",
  });
}

function entry(id: string, builderId: string, projectId?: string): WorkEntry {
  return workEntrySchema.parse({
    id,
    builderId,
    projectId,
    source: "manual",
    visibility: "public",
    title: `Update ${id}`,
    dateKey: "2026-10-02",
    occurredAt: "2026-10-02T00:00:00Z",
    createdAt: "2026-10-02T00:00:00Z",
  });
}

function repo(owner: string, name: string): ImportedProject {
  return {
    fullName: `${owner}/${name}`,
    name,
    owner,
    ownerIsOrg: false,
    private: false,
    description: `${name} says what it is`,
    topics: [],
    languages: ["TypeScript"],
    liveUrl: null,
    liveUrlSource: null,
    liveStatus: null,
    lastDeploy: null,
    deployHistory: [],
    iconUrl: null,
    lastCommit: null,
    pushedAt: "2026-11-15T12:00:00.000Z",
    commits30d: 9,
    commitsCapped: false,
    agentCommits30d: 0,
    activeDays30d: 4,
    people: [owner],
    agents: [],
    stage: "building",
    findings: [],
  };
}

/** A Grid with one public repo and one kept to a team. */
function grid(owner: string): ImportState {
  return {
    login: owner,
    importedAt: "2026-11-18T00:00:00.000Z",
    source: "oauth",
    projects: [repo(owner, "shown-repo"), repo(owner, "team-repo")],
    choices: {
      [`${owner}/shown-repo`]: { show: true, public: true, sharing: "public" },
      [`${owner}/team-repo`]: { show: true, sharing: "team", team: ["Sam"] },
    },
  };
}

/** The public page's read: the projects it shows, as the record read gives them. */
function record(
  handle: string,
  projects: Project[],
  more: Partial<PublicBuilderRecordProjection> = {},
): PublicBuilderRecordProjection {
  return {
    builder: { name: `Builder ${handle}`, handle, track: "builder", tags: [] },
    privacy: "public",
    profileUrl: `https://buffalo.test/b/${handle}`,
    jsonUrl: `https://buffalo.test/b/${handle}/json`,
    cacheScope: "public",
    agentIdentity: { seekingTypes: [], metric: null, createdAt: null },
    projects: toPublicClientProjects(
      projects.filter((one) => one.privacy === "public"),
    ),
    vouches: [],
    workEntries: [],
    ownerCreditsByProject: {},
    organizationCredits: [],
    personCredits: [],
    partyCredits: [],
    ...more,
  };
}

function deps(
  builders: BuilderReadModel[],
  projects: Record<string, Project[]>,
  entries: Record<string, WorkEntry[]>,
  pages: {
    records?: Record<string, PublicBuilderRecordProjection | "not-found">;
    grids?: Record<string, ImportState>;
  } = {},
): PublicBuilderDirectoryDependencies {
  return {
    listPublicBuilders: async () => builders,
    getBuilderProjects: async (uid) => projects[uid] ?? [],
    getPublicWorkEntries: async (uid) => entries[uid] ?? [],
    readPublicRecord: async (handle) => {
      const page = pages.records?.[handle];
      if (page === "not-found") {
        return { status: "not-found" };
      }
      return {
        status: "found",
        value: page ?? record(handle, projects[handle] ?? []),
      };
    },
    readGrid: async (uid) => pages.grids?.[uid] ?? null,
  };
}

describe("public builder directory", () => {
  it("lists only opted-in public Builders with something to show", async () => {
    const directory = await listPublicBuilderDirectory(
      {},
      deps(
        [
          builder("shown"),
          builder("updates-only"),
          builder("private", { privacy: "private" }),
          builder("link-only", { privacy: "link" }),
          builder("unlisted", { showInDirectory: false }),
          builder("empty"),
          builder("private-projects-only"),
          builder("hidden-project-update"),
        ],
        {
          shown: [
            project("launch", "shown", "public"),
            project("secret", "shown", "private"),
          ],
          private: [project("p", "private", "public")],
          "link-only": [project("l", "link-only", "public")],
          unlisted: [project("u", "unlisted", "public")],
          "private-projects-only": [
            project("draft", "private-projects-only", "private"),
          ],
          "hidden-project-update": [
            project("hidden", "hidden-project-update", "private"),
          ],
        },
        {
          "updates-only": [entry("e1", "updates-only")],
          "hidden-project-update": [
            entry("e2", "hidden-project-update", "hidden"),
          ],
        },
      ),
    );

    // Updates alone put no Work on the page, so the page has nothing to list.
    expect(directory.map((item) => item.handle)).toEqual(["shown"]);
    const shown = directory[0]!;
    expect(shown.visibleProjectCount).toBe(1);
    expect(shown.projects).toEqual([
      {
        id: "launch",
        slug: "launch",
        title: "Project launch",
        href: "/b/shown/launch",
      },
    ]);
    expect(JSON.stringify(directory)).not.toContain("secret");
    expect(JSON.stringify(directory)).not.toContain("@example.com");
  });

  it("lists a builder whose page shows only Grid work, counting Work as the page does", async () => {
    const directory = await listPublicBuilderDirectory(
      {},
      deps(
        [builder("grid-only"), builder("mixed")],
        { mixed: [project("launch", "mixed", "public")] },
        {},
        {
          grids: { "grid-only": grid("grid-only"), mixed: grid("mixed") },
          records: {
            mixed: record("mixed", [project("launch", "mixed", "public")], {
              // SAFETY: the page reads only these fields of a credit.
              partyCredits: [
                {
                  id: "c1",
                  projectTitle: "Mural wall",
                  projectPath: "/b/maya/mural-wall",
                  partyLabel: "Helped make",
                  builderName: "Maya",
                  creditedAt: "2026-11-17T13:00:00.000Z",
                },
              ] as PublicBuilderRecordProjection["partyCredits"],
            }),
          },
        },
      ),
    );
    const byHandle = Object.fromEntries(
      directory.map((entry) => [entry.handle, entry]),
    );
    // One public repo; the team-only repo stays off the page and the count.
    expect(byHandle["grid-only"]).toMatchObject({
      workCount: 1,
      visibleProjectCount: 0,
      work: [{ id: "made:grid-only/shown-repo", title: "shown-repo" }],
    });
    // A Project, a public repo and a credit: three rows of Work on the page.
    expect(byHandle["mixed"]!.workCount).toBe(3);
    expect(JSON.stringify(directory)).not.toContain("team-repo");
  });

  it("never lists a builder whose public page does not open", async () => {
    const directory = await listPublicBuilderDirectory(
      {},
      deps(
        [builder("closed")],
        { closed: [project("launch", "closed", "public")] },
        {},
        { records: { closed: "not-found" } },
      ),
    );
    expect(directory).toEqual([]);
  });

  it("propagates an unavailable public page instead of dropping the builder", async () => {
    await expect(
      listPublicBuilderDirectory(
        {},
        {
          ...deps([builder("down")], {}, {}),
          readPublicRecord: async () => ({
            status: "unavailable",
            cause: "aggregates",
          }),
        },
      ),
    ).rejects.toThrow("unavailable");
  });

  it("propagates storage failures so each surface chooses its fallback", async () => {
    await expect(
      listPublicBuilderDirectory(
        {},
        {
          ...deps([], {}, {}),
          listPublicBuilders: async () => {
            throw new Error("down");
          },
        },
      ),
    ).rejects.toThrow("down");
  });
});
