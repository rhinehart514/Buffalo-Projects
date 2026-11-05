import { projectSchema } from "@buffalo/schema";
import { describe, expect, it, vi } from "vitest";

import {
  resolveOwnerBuilderPreviewRecord,
  resolvePublicBuilderRecord,
  type PublicBuilderReadDependencies,
} from "@/composition/publicBuilderReads";
import {
  extractSkillEvidence,
  resolveOwnSkills,
  shownSkillsForReader,
  emptyDecision,
  type SkillAudience,
} from "@/projects/skills";
import { entry } from "@/projects/skills/__tests__/fixtures";
import type { BuilderReadModel } from "@/domain/builderContract";

const at = new Date("2026-10-07T12:00:00Z");
const owner: BuilderReadModel = {
  uid: "owner",
  handle: "avery",
  name: "Avery",
  email: "avery@example.test",
  track: "builder",
  role: "builder",
  mode: "solo",
  tags: [],
  privacy: "public",
  createdAt: at,
  lastActiveAt: at,
};

function setup(audiences: SkillAudience[] = [{ kind: "profile" }]) {
  const projects = ["public", "private", "link"].map((privacy) => ({
    ...projectSchema.parse({
      id: `${privacy}-project`,
      builderId: "owner",
      title: `${privacy} work`,
      description: "Sensor work",
      privacy,
      collaboratorIds: ["collaborator"],
      createdAt: at,
      lastActiveAt: at,
    }),
    shareToken: "project-token",
  }));
  const evidence = extractSkillEvidence([
    entry({
      id: "public-line",
      title: "Soldered the public board",
      visibility: "public",
      projectId: "public-project",
    }),
    entry({
      id: "private-project-line",
      title: "Wrote SQL queries for the sensor",
      visibility: "public",
      projectId: "private-project",
    }),
    entry({
      id: "private-entry",
      title: "Built the Python collector",
      visibility: "private",
      projectId: "public-project",
    }),
    entry({
      id: "link-line",
      title: "Exported sensor readings to Excel",
      visibility: "public",
      projectId: "link-project",
    }),
  ]);
  const shown = resolveOwnSkills({
    evidence,
    decisions: ["soldering", "sql", "python", "excel"].map((skill) => ({
      ...emptyDecision(skill, at.toISOString()),
      confirmedAt: at.toISOString(),
      audiences,
    })),
    vouches: [],
    entriesRead: 4,
    projectsRead: 3,
  }).shown;
  const deps: PublicBuilderReadDependencies = {
    getBuilder: vi.fn(async () => owner),
    getProjects: vi.fn(async () => projects),
    getProject: vi.fn(async () => null),
    getVouches: vi.fn(async () => []),
    getPublicWork: vi.fn(async () => []),
    getProjectWork: vi.fn(async () => []),
    getOwnerCredits: vi.fn(async () => []),
    shareRoom: vi.fn(async () => false),
    getShownSkills: vi.fn(async (_uid, reader) =>
      shownSkillsForReader(shown, reader),
    ),
  };
  return deps;
}

const input = {
  handle: "avery",
  siteUrl: "https://buffalo.test",
  mode: "full" as const,
};
async function projection(
  deps: PublicBuilderReadDependencies,
  extra: Partial<typeof input> & { token?: string; readerUid?: string } = {},
) {
  const result = await resolvePublicBuilderRecord({ ...input, ...extra }, deps);
  expect(result.status).toBe("found");
  if (result.status !== "found" || !("projects" in result.value)) {
    throw new Error("Expected full public projection");
  }
  return result.value;
}

describe("public profile Shown skills", () => {
  it("rejects private profiles before reading skills, even for a collaborator", async () => {
    const deps = setup();
    deps.getBuilder = vi.fn(async () => ({ ...owner, privacy: "private" }));
    expect(
      await resolvePublicBuilderRecord(
        { ...input, readerUid: "collaborator" },
        deps,
      ),
    ).toEqual({ status: "not-found" });
    expect(deps.getShownSkills).not.toHaveBeenCalled();
  });

  it("requires the current link token and admits only its visible evidence", async () => {
    const deps = setup();
    deps.getBuilder = vi.fn(async () => ({
      ...owner,
      privacy: "link",
      shareToken: "profile-token",
    }));
    for (const token of [undefined, "wrong", "project-token"]) {
      expect(
        await resolvePublicBuilderRecord({ ...input, token }, deps),
      ).toEqual({ status: "not-found" });
    }
    const view = await projection(deps, { token: "profile-token" });
    expect(view.shownSkills?.map((skill) => skill.skill)).toEqual([
      "soldering",
    ]);
    expect(view.cacheScope).toBe("private");
  });

  it("hides private entries and private/link project evidence from the public", async () => {
    const view = await projection(setup());
    expect(view.shownSkills?.map((skill) => skill.skill)).toEqual([
      "soldering",
    ]);
    expect(JSON.stringify(view.shownSkills)).not.toContain(
      "private-project-line",
    );
    const link = await projection(setup(), { token: "project-token" });
    expect(link.shownSkills?.map((skill) => skill.skill).sort()).toEqual([
      "excel",
      "soldering",
    ]);
  });

  it("verifies the collaborator audience and still hides private entries", async () => {
    const deps = setup([{ kind: "community" }]);
    expect((await projection(deps)).shownSkills).toEqual([]);
    expect(
      (await projection(deps, { readerUid: "stranger" })).shownSkills,
    ).toEqual([]);
    const view = await projection(deps, { readerUid: "collaborator" });
    expect(view.shownSkills?.map((skill) => skill.skill).sort()).toEqual([
      "excel",
      "soldering",
      "sql",
    ]);
    expect(view.shownSkills?.some((skill) => skill.skill === "python")).toBe(
      false,
    );
    expect(view.cacheScope).toBe("private");
    // Skill audience doesn't publish the private Project itself.
    expect(view.projects.map((project) => project.id)).toEqual([
      "public-project",
    ]);
  });

  it("admits room members without granting private project access", async () => {
    const deps = setup([{ kind: "community" }]);
    deps.shareRoom = vi.fn(async (_owner, reader) => reader === "room-member");
    expect(
      (await projection(deps, { readerUid: "room-member" })).shownSkills?.map(
        (skill) => skill.skill,
      ),
    ).toEqual(["soldering"]);
  });

  it("previews only profile-shared evidence for a private profile's owner", async () => {
    const deps = setup();
    deps.getBuilder = vi.fn(async () => ({ ...owner, privacy: "private" }));
    const result = await resolveOwnerBuilderPreviewRecord(
      { uid: "owner", handle: "avery", siteUrl: input.siteUrl },
      deps,
    );
    expect(
      result.status === "found" &&
        result.value.shownSkills?.map((skill) => skill.skill),
    ).toEqual(["soldering"]);
  });

  it("isolates skills outages from the public record", async () => {
    const deps = setup();
    deps.getShownSkills = vi.fn(async () => {
      throw new Error("Skills unavailable");
    });
    expect((await projection(deps)).shownSkills).toEqual([]);
  });
});
