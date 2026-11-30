import { projectSchema } from "@buffalo/schema";
import { describe, expect, it, vi } from "vitest";

import {
  listPublicProjectRecords,
  resolveOwnerBuilderPreviewRecord,
  type PublicBuilderReadDependencies,
} from "./publicBuilderReads";
import type { BuilderReadModel } from "@/domain/builderContract";

const now = new Date("2026-09-03T12:00:00.000Z");

function builder(uid = "builder-1"): BuilderReadModel {
  return {
    uid,
    name: "Jordan Builder",
    handle: "jordan",
    email: "jordan@example.com",
    track: "builder",
    role: "builder",
    mode: "solo",
    tags: ["Buffalo"],
    privacy: "private",
    createdAt: now,
    lastActiveAt: now,
  };
}

function dependencies(owner: BuilderReadModel): PublicBuilderReadDependencies {
  return {
    getBuilder: vi.fn(async () => owner),
    getProjects: vi.fn(async () => [
      projectSchema.parse({
        id: "public-project",
        builderId: owner.uid,
        title: "Public work",
        description: "Visible in the preview",
        privacy: "public",
        createdAt: now,
        lastActiveAt: now,
      }),
      projectSchema.parse({
        id: "private-project",
        builderId: owner.uid,
        title: "Private work",
        description: "Never projected",
        privacy: "private",
        createdAt: now,
        lastActiveAt: now,
      }),
    ]),
    getProject: vi.fn(async () => null),
    getVouches: vi.fn(async () => []),
    getPublicWork: vi.fn(async () => []),
    getProjectWork: vi.fn(async () => []),
    getOwnerCredits: vi.fn(async () => []),
    getOrganizationCredits: vi.fn(async () => []),
  };
}

describe("resolveOwnerBuilderPreviewRecord", () => {
  it("renders the owner's public projection without admitting private Projects", async () => {
    const owner = builder();
    const result = await resolveOwnerBuilderPreviewRecord(
      {
        uid: owner.uid,
        handle: owner.handle,
        siteUrl: "https://buffaloprojects.com",
      },
      dependencies(owner),
    );

    expect(result.status).toBe("found");
    if (result.status !== "found") {
      throw new Error("Expected an owner preview projection.");
    }
    expect(result.value.projects.map((project) => project.id)).toEqual([
      "public-project",
    ]);
    expect(result.value.hiddenProjectCount).toBe(1);
    expect(result.value.profileToken).toBeUndefined();
  });

  it("reads vouches only on the page the owner edits, never in a preview or a public read", async () => {
    const owner = builder();
    const base = dependencies(owner);
    const vouch = (id: string, hidden: boolean) => ({
      id,
      builderId: owner.uid,
      token: `${id}-token`,
      authorName: "Sam",
      authorRole: null,
      text: "Built it with us.",
      createdAt: now,
      completedAt: now,
      visible: hidden ? false : undefined,
      hiddenBy: hidden ? ("owner" as const) : undefined,
    });
    const deps: PublicBuilderReadDependencies = {
      ...base,
      getVouches: vi.fn(async (_uid, options) =>
        options?.includeHidden
          ? [vouch("shown", false), vouch("hidden", true)]
          : [vouch("shown", false)],
      ),
    };
    const input = {
      uid: owner.uid,
      handle: owner.handle,
      siteUrl: "https://buffaloprojects.com",
    };

    const preview = await resolveOwnerBuilderPreviewRecord(input, deps);
    const edit = await resolveOwnerBuilderPreviewRecord(
      { ...input, includeHiddenVouches: true },
      deps,
    );

    expect(preview.status === "found" && preview.value.vouches).toEqual([]);
    expect(
      edit.status === "found" &&
        edit.value.vouches.map(({ id, hiddenBy }) => ({ id, hiddenBy })),
    ).toEqual([{ id: "shown" }, { id: "hidden", hiddenBy: "owner" }]);
  });

  it("reads a co-owned Project's asks under the host that stores it", async () => {
    const owner = builder("co-owner");
    const asks = vi.fn(async (ownerId: string, ids: readonly string[]) =>
      ownerId === "host" && ids.includes("shared")
        ? {
            shared: [
              {
                id: "ask-1",
                revision: 2,
                title: "Hands",
                text: "Saturday priming.",
                kind: "need" as const,
                reach: null,
                expiresOn: "2026-12-20",
                status: "open" as const,
                resolution: null,
                updatedAt: now.toISOString(),
                url: "https://buffaloprojects.com/asks/ask-1",
                responseUrl: "https://buffaloprojects.com/asks/ask-1#respond",
              },
            ],
          }
        : {},
    );
    const result = await resolveOwnerBuilderPreviewRecord(
      {
        uid: owner.uid,
        handle: owner.handle,
        siteUrl: "https://buffaloprojects.com",
      },
      {
        ...dependencies(owner),
        getAsks: asks,
        getProjects: vi.fn(async () => [
          projectSchema.parse({
            id: "shared",
            builderId: "host",
            title: "Shared mural",
            description: "Co-owned",
            privacy: "public",
            coOwnerIds: [owner.uid],
            ownerPageVisible: [owner.uid],
            createdAt: now,
            lastActiveAt: now,
          }),
        ]),
      },
    );

    expect(asks).toHaveBeenCalledWith("host", ["shared"]);
    expect(
      result.status === "found" && result.value.projects[0]?.asks?.length,
    ).toBe(1);
  });

  it("refuses a preview when the authenticated uid does not own the handle", async () => {
    const result = await resolveOwnerBuilderPreviewRecord(
      {
        uid: "different-builder",
        handle: "jordan",
        siteUrl: "https://buffaloprojects.com",
      },
      dependencies(builder()),
    );

    expect(result).toEqual({ status: "not-found" });
  });
});

describe("listPublicProjectRecords", () => {
  const listed = (uid: string, handle: string): BuilderReadModel => ({
    ...builder(uid),
    handle,
    privacy: "public",
  });

  it("lists only public Projects of listed builders, and counts a builder it could not read", async () => {
    const ada = listed("ada", "ada");
    const linkOnly = { ...listed("link", "link"), privacy: "link" as const };
    const unlisted = { ...listed("quiet", "quiet"), showInDirectory: false };
    const broken = listed("broken", "broken");
    const base = dependencies(ada);
    const result = await listPublicProjectRecords(
      async () => [ada, linkOnly, unlisted, broken],
      {
        ...base,
        getProjects: vi.fn(async (uid: string) => {
          if (uid === "broken") {
            throw new Error("storage down");
          }
          return base.getProjects(uid);
        }),
      },
    );

    expect(
      result.listings.map(({ handle, project }) => [handle, project.id]),
    ).toEqual([["ada", "public-project"]]);
    expect(result.unreadBuilders).toBe(1);
  });

  it("lists nothing while public profiles are closed", async () => {
    const previous = process.env["PUBLIC_PROFILES_OPEN"];
    process.env["PUBLIC_PROFILES_OPEN"] = "false";
    try {
      const listBuilders = vi.fn(async () => [listed("ada", "ada")]);
      const result = await listPublicProjectRecords(
        listBuilders,
        dependencies(listed("ada", "ada")),
      );
      expect(result).toEqual({ listings: [], unreadBuilders: 0 });
      expect(listBuilders).not.toHaveBeenCalled();
    } finally {
      process.env["PUBLIC_PROFILES_OPEN"] = previous;
    }
  });
});
