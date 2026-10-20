import { describe, expect, it, vi } from "vitest";

import {
  createProjectStatusService,
  projectMembers,
  storedMemberFrom,
  type ProjectStatusDependencies,
  type StoredMember,
} from "./service";

import { BuildForbidden } from "@/building/store";
import { emptyModel } from "@/projectModel/core";
import type { Project, WorkEntry } from "@/types/domain";

const now = new Date("2026-10-19T16:00:00Z");

function project(overrides: Partial<Project> = {}): Project {
  return {
    id: "bp",
    builderId: "jacob",
    title: "Buffalo Projects",
    description: "",
    privacy: "private",
    order: 0,
    coOwnerIds: ["marshall"],
    collaboratorIds: ["noah"],
    createdAt: now,
    lastActiveAt: now,
    ...overrides,
  };
}

function entry(
  builderId: string,
  overrides: Partial<WorkEntry> = {},
): WorkEntry {
  return {
    id: `e-${builderId}`,
    builderId,
    projectId: "bp",
    source: "manual",
    title: `${builderId} shipped`,
    visibility: "project",
    dateKey: "2026-10-18",
    occurredAt: new Date("2026-10-18T12:00:00Z"),
    createdAt: new Date("2026-10-18T12:00:00Z"),
    ...overrides,
  };
}

const people = new Map<string, StoredMember>([
  [
    "jacob",
    { name: "Jacob", handle: "jacob", profilePublic: true, disabled: false },
  ],
  [
    "marshall",
    {
      name: "Marshall",
      handle: "marshall",
      profilePublic: true,
      disabled: false,
    },
  ],
  [
    "noah",
    { name: "Noah", handle: "noah", profilePublic: false, disabled: false },
  ],
]);

function deps(
  overrides: Partial<ProjectStatusDependencies> = {},
): ProjectStatusDependencies {
  const shared = project();
  return {
    resolveReadableProject: vi.fn(
      async (projectId: string, viewerId: string) =>
        projectId === "bp" && ["jacob", "marshall", "noah"].includes(viewerId)
          ? { project: shared, storageOwnerId: "jacob" }
          : null,
    ),
    getMemberProjects: vi.fn(async () => [shared]),
    readEntries: vi.fn(async () => [entry("noah"), entry("marshall")]),
    readBuilders: vi.fn(
      async (ids: readonly string[]) =>
        new Map(
          ids.flatMap((id) => {
            const stored = people.get(id);
            return stored ? [[id, stored] as const] : [];
          }),
        ),
    ),
    modelEnabledBuilders: vi.fn(async () => new Set<string>()),
    readModel: vi.fn(async () => emptyModel("jacob", "bp")),
    readPresence: vi.fn(async () => []),
    readTasks: vi.fn(async () => []),
    now: () => now,
    ...overrides,
  };
}

describe("project status service", () => {
  it("lets a collaborator read shared status without the model allowlist", async () => {
    const dependencies = deps();
    const service = createProjectStatusService(dependencies);

    const status = await service.readProjectStatus("noah", "bp");

    expect(status?.viewer).toEqual({
      builderId: "noah",
      role: "collaborator",
      canEditModel: false,
    });
    expect(status?.modelEnabled).toBe(false);
    expect(dependencies.readModel).not.toHaveBeenCalled();
    expect(dependencies.readEntries).toHaveBeenCalledWith("noah", {
      storageOwnerId: "jacob",
      project: expect.objectContaining({ id: "bp" }),
    });
    expect(status?.shipped.map((item) => item.builderId)).toEqual([
      "noah",
      "marshall",
    ]);
    expect(
      status?.members.map((item) => [
        item.builderId,
        item.role,
        item.profileHref,
      ]),
    ).toEqual([
      ["jacob", "owner", "/b/jacob"],
      ["marshall", "co_owner", "/b/marshall"],
      ["noah", "collaborator", null],
    ]);
  });

  it("returns nothing for someone who is not on the Project", async () => {
    const dependencies = deps();
    const service = createProjectStatusService(dependencies);

    await expect(
      service.readProjectStatus("stranger", "bp"),
    ).resolves.toBeNull();
    expect(dependencies.readEntries).not.toHaveBeenCalled();
    expect(dependencies.readBuilders).not.toHaveBeenCalled();
  });

  it("adds model parts for an allowlisted viewer and degrades when the model is unreadable", async () => {
    const enabled = deps({
      modelEnabledBuilders: vi.fn(async () => new Set(["jacob"])),
    });
    const status = await createProjectStatusService(enabled).readProjectStatus(
      "jacob",
      "bp",
    );
    expect(status?.modelEnabled).toBe(true);
    expect(status?.viewer.canEditModel).toBe(true);
    expect(enabled.readModel).toHaveBeenCalledWith("jacob", {
      ownerId: "jacob",
      projectId: "bp",
    });

    const unreadable = deps({
      modelEnabledBuilders: vi.fn(async () => new Set(["jacob"])),
      readTasks: vi.fn(async () => {
        throw new BuildForbidden("Project access is required");
      }),
    });
    const degraded = await createProjectStatusService(
      unreadable,
    ).readProjectStatus("jacob", "bp");
    expect(degraded?.modelEnabled).toBe(false);
    expect(degraded?.shipped).toHaveLength(2);
  });

  it("propagates infrastructure failures instead of hiding them", async () => {
    const failing = deps({
      modelEnabledBuilders: vi.fn(async () => new Set(["jacob"])),
      readModel: vi.fn(async () => {
        throw new Error("Firestore unavailable");
      }),
    });
    await expect(
      createProjectStatusService(failing).readProjectStatus("jacob", "bp"),
    ).rejects.toThrow("Firestore unavailable");
  });

  it("reads every member Project once for the team view and reports what it left out", async () => {
    const many = Array.from({ length: 32 }, (_, index) =>
      project(
        index === 0
          ? { id: "p0", builderId: "marshall", coOwnerIds: ["jacob"] }
          : { id: `p${index}` },
      ),
    );
    const dependencies = deps({
      getMemberProjects: vi.fn(async () => many),
      readEntries: vi.fn(async () => []),
    });

    const team =
      await createProjectStatusService(dependencies).readTeamStatus("jacob");

    expect(team.projects).toHaveLength(30);
    expect(team.omitted).toBe(2);
    expect(dependencies.readBuilders).toHaveBeenCalledOnce();
    expect(dependencies.modelEnabledBuilders).toHaveBeenCalledOnce();
    expect(
      team.projects.find((item) => item.project.id === "p0")?.project.ownerId,
    ).toBe("marshall");
  });

  it("follows Project enrollment, not the viewer, for model parts", async () => {
    const enrolled = deps({
      modelEnabledBuilders: vi.fn(async (ids: readonly string[]) => {
        expect(ids).toEqual(["jacob", "marshall"]);
        return new Set(["jacob"]);
      }),
    });
    const status = await createProjectStatusService(enrolled).readProjectStatus(
      "noah",
      "bp",
    );
    expect(status?.modelEnabled).toBe(true);
    expect(status?.viewer.canEditModel).toBe(false);
    expect(enrolled.readModel).toHaveBeenCalledWith("noah", {
      ownerId: "jacob",
      projectId: "bp",
    });

    const team = await createProjectStatusService(
      deps({
        getMemberProjects: vi.fn(async () => [
          project(),
          project({ id: "other", builderId: "dana", coOwnerIds: [] }),
        ]),
        readEntries: vi.fn(async () => []),
        modelEnabledBuilders: vi.fn(async () => new Set(["jacob"])),
      }),
    ).readTeamStatus("noah");
    const enabledById = Object.fromEntries(
      team.projects.map((item) => [item.project.id, item.modelEnabled]),
    );
    expect(enabledById).toEqual({ bp: true, other: false });
  });
});

describe("members and profiles", () => {
  it("lists each member once with their strongest role", () => {
    expect(
      projectMembers(
        project({
          coOwnerIds: ["marshall", "jacob"],
          collaboratorIds: ["noah", "marshall"],
          collaborators: [
            {
              builderId: "ava",
              role: "designer",
              joinedAt: now,
              invitedBy: "jacob",
            },
          ],
        }),
      ),
    ).toEqual([
      { builderId: "jacob", role: "owner" },
      { builderId: "marshall", role: "co_owner" },
      { builderId: "noah", role: "collaborator" },
      { builderId: "ava", role: "collaborator" },
    ]);
  });

  it("treats only a public profile as linkable", () => {
    expect(
      storedMemberFrom({ name: "A", handle: "a", privacy: "public" }),
    ).toEqual({ name: "A", handle: "a", profilePublic: true, disabled: false });
    expect(
      storedMemberFrom({ handle: "b", privacy: "link" }).profilePublic,
    ).toBe(false);
    expect(storedMemberFrom({ handle: "c" }).profilePublic).toBe(false);
    expect(
      storedMemberFrom({ handle: "d", profilePublic: true }).profilePublic,
    ).toBe(true);
    expect(storedMemberFrom({ status: "suspended" }).disabled).toBe(true);
    expect(storedMemberFrom({ name: 42, privacy: "weird" })).toEqual({
      name: null,
      handle: null,
      profilePublic: false,
      disabled: false,
    });
  });
});
