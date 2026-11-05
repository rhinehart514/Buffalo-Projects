import { projectSchema, workEntrySchema } from "@buffalo/schema";
import { describe, expect, it } from "vitest";

import {
  listPublicBuilderDirectory,
  type PublicBuilderDirectoryDependencies,
} from "./publicBuilderDirectory";

import type { BuilderReadModel } from "@/domain/builderContract";
import type { Project } from "@/domain/projectContract";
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

function deps(
  builders: BuilderReadModel[],
  projects: Record<string, Project[]>,
  entries: Record<string, WorkEntry[]>,
): PublicBuilderDirectoryDependencies {
  return {
    listPublicBuilders: async () => builders,
    getBuilderProjects: async (uid) => projects[uid] ?? [],
    getPublicWorkEntries: async (uid) => entries[uid] ?? [],
    getVouches: async () => [],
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

    expect(directory.map((item) => item.handle)).toEqual([
      "shown",
      "updates-only",
    ]);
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
    expect(directory[1]!.publicWorkEntryCount).toBe(1);
    expect(directory[1]!.visibleProjectCount).toBe(0);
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
