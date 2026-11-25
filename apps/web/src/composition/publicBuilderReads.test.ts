import { projectSchema } from "@buffalo/schema";
import { describe, expect, it, vi } from "vitest";

import {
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

  it("keeps what the owner hid only on the page they edit, never in a preview", async () => {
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

    expect(preview.status === "found" && preview.value.vouches).toEqual([
      expect.objectContaining({ id: "shown" }),
    ]);
    expect(
      edit.status === "found" &&
        edit.value.vouches.map(({ id, hiddenBy }) => ({ id, hiddenBy })),
    ).toEqual([{ id: "shown" }, { id: "hidden", hiddenBy: "owner" }]);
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
