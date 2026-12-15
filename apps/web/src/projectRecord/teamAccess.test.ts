// @vitest-environment node
import { describe, expect, it } from "vitest";

import { authorize, RecordRuleBroken } from "./core";
import { readHandoffTargets } from "./handoffStore";
import {
  changeProjectMembers,
  createProject,
  loadProject,
  personGrant,
} from "./store";
import {
  linkProjectToTeam,
  releaseLink,
  syncTeamAccess,
  unlinkProjectFromTeam,
} from "./teamLinksStore";

import { createFirestoreFixture } from "@/test/firestoreFixture";

const NOW = new Date("2026-12-15T17:00:00Z");
const ana = personGrant("ana");
const bo = personGrant("bo");

async function teamProject() {
  const { db } = createFirestoreFixture();
  const project = await createProject(
    db,
    ana,
    { name: "Kiln", line: "", status: "active" },
    NOW,
  );
  await linkProjectToTeam(db, ana, project.id, "t1", NOW);
  return { db, id: project.id };
}

describe("being on a team is working on its projects (12/15)", () => {
  it("puts teammates on the team's projects as contributors, and takes off only them", async () => {
    const { db, id } = await teamProject();
    expect(
      await syncTeamAccess(db, id, new Set(["ana", "bo", "cy"]), NOW),
    ).toEqual({ added: ["bo", "cy"], removed: [] });
    const shared = await loadProject(db, id);
    expect(shared.members).toEqual({
      ana: "owner",
      bo: "contributor",
      cy: "contributor",
    });
    expect(shared.memberIds.sort()).toEqual(["ana", "bo", "cy"]);
    // A teammate works on it: reads, records, and can be handed work.
    expect(() => authorize(bo, shared, "record")).not.toThrow();
    expect(() => authorize(bo, shared, "manage")).toThrow(RecordRuleBroken);
    const targets = await readHandoffTargets(db, ana, shared);
    expect(targets.map((t) => ("id" in t.to ? t.to.id : null))).toEqual(
      expect.arrayContaining(["bo", "cy"]),
    );

    // Again changes nothing.
    expect(
      await syncTeamAccess(db, id, new Set(["ana", "bo", "cy"]), NOW),
    ).toEqual({ added: [], removed: [] });

    // Cy leaves the team: off the project at once; bo stays.
    expect(await syncTeamAccess(db, id, new Set(["ana", "bo"]), NOW)).toEqual({
      added: [],
      removed: ["cy"],
    });
    const after = await loadProject(db, id);
    expect(() => authorize(personGrant("cy"), after, "read")).toThrow(
      "Project is unavailable",
    );
  });

  it("never takes off someone the owners put on the project themselves", async () => {
    const { db, id } = await teamProject();
    await changeProjectMembers(db, ana, id, { add: { dee: "viewer" } }, NOW);
    await syncTeamAccess(db, id, new Set(["ana", "bo", "dee"]), NOW);
    expect((await loadProject(db, id)).members).toEqual({
      ana: "owner",
      bo: "contributor",
      dee: "viewer",
    });
    await releaseLink(db, id, NOW);
    expect((await loadProject(db, id)).members).toEqual({
      ana: "owner",
      dee: "viewer",
    });
  });

  it("taking a project out of its team takes the teammates off it", async () => {
    const { db, id } = await teamProject();
    await syncTeamAccess(db, id, new Set(["ana", "bo"]), NOW);
    expect(
      await unlinkProjectFromTeam(db, ana, id, "t1", { teamOwner: false }),
    ).toBe(true);
    expect((await loadProject(db, id)).members).toEqual({ ana: "owner" });
  });

  it("a teammate can't take someone else's project out of the team", async () => {
    const { db, id } = await teamProject();
    await syncTeamAccess(db, id, new Set(["ana", "bo"]), NOW);
    await expect(
      unlinkProjectFromTeam(db, bo, id, "t1", { teamOwner: false }),
    ).rejects.toThrow(RecordRuleBroken);
    expect((await loadProject(db, id)).members.bo).toBe("contributor");
  });
});
