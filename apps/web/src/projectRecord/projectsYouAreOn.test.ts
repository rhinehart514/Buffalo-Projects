// @vitest-environment node
import type { Firestore } from "firebase-admin/firestore";
import { describe, expect, it } from "vitest";

import {
  readBuilderPage,
  readProjectPage,
  readProjectsYouAreOn,
} from "./publicRead";
import {
  attachSource,
  changeProjectMembers,
  createProject,
  deleteProject,
  personGrant,
  recordEvents,
} from "./store";
import {
  linkProjectToTeam,
  syncTeamAccess,
  unlinkProjectFromTeam,
} from "./teamLinksStore";

import { createFirestoreFixture } from "@/test/firestoreFixture";

// 12/15: putting a project in a team shares it with the team. Everyone on the
// team is on it as a contributor, so Projects lists it and its page opens for
// them with its record, under its owner's address, and never for anyone else.

const NOW = new Date("2026-12-16T15:00:00.000Z");
const ana = personGrant("ana");

async function seedBuilder(db: Firestore, uid: string, handle: string) {
  await db
    .collection("builders")
    .doc(uid)
    .set({
      name: handle.toUpperCase(),
      handle,
      email: `${handle}@example.test`,
      privacy: "public",
      bio: "Builds things.",
      contact: { kind: "site", url: `https://${handle}.dev` },
    });
  await db.collection("handleIndex").doc(handle).set({ uid });
}

/** Ana's project in team t1, with one line she hasn't shown anyone. */
async function teamProject() {
  const { db } = createFirestoreFixture();
  await Promise.all([
    seedBuilder(db, "ana", "ana"),
    seedBuilder(db, "bo", "bo"),
    seedBuilder(db, "cy", "cy"),
  ]);
  const project = await createProject(
    db,
    ana,
    { name: "Kiln", line: "Kiln fires pots.", status: "active" },
    NOW,
  );
  const source = await attachSource(
    db,
    ana,
    project.id,
    {
      kind: "repo",
      ref: "https://github.com/ana/kiln",
      countsPublicly: false,
    },
    NOW,
  );
  await recordEvents(
    db,
    {
      actor: { kind: "source", sourceId: source.id, adapter: "github" },
      principalId: "ana",
      scopes: ["read", "record"],
      projectIds: [project.id],
    },
    project.id,
    [
      {
        clientId: "commit-kiln",
        kind: "commit",
        title: "Glaze the importer",
        at: "2026-12-15T12:00:00.000Z",
        sourceId: source.id,
      },
    ],
    NOW,
  );
  await linkProjectToTeam(db, ana, project.id, "t1", NOW);
  await syncTeamAccess(db, project.id, new Set(["ana", "bo"]), NOW);
  return { db, id: project.id };
}

describe("projects you are on (12/15)", () => {
  it("lists a team's project for a teammate, under its owner's address, with its whole record", async () => {
    const { db, id } = await teamProject();
    const [kiln, ...rest] = await readProjectsYouAreOn(db, "bo", NOW);
    expect(rest).toEqual([]);
    expect(kiln?.role).toBe("contributor");
    expect(kiln?.owner).toEqual({ uid: "ana", name: "ANA" });
    expect(kiln?.view.path).toBe(`/b/ana/${id}`);
    expect(kiln?.view.lines.map((line) => line.title)).toContain(
      "Glaze the importer",
    );
    // A private source (countsPublicly off) is read by its people too.
    expect(kiln?.view.sources.map((source) => source.label)).toEqual([
      "https://github.com/ana/kiln",
    ]);
    // Ana's own list is unchanged, and lists none of this twice.
    expect(await readProjectsYouAreOn(db, "ana", NOW)).toEqual([]);
    // Bo's builder page still holds only what Bo owns.
    const bos = await readBuilderPage(db, "bo", "bo", NOW);
    expect(bos && "projects" in bos ? bos.projects : null).toEqual([]);
  });

  it("opens its page for a teammate as one of its people, without the owner's profile", async () => {
    const { db, id } = await teamProject();
    const page = await readProjectPage(db, "ana", id, "bo", NOW);
    expect(page?.isOwner).toBe(false);
    expect(page?.role).toBe("contributor");
    expect(page?.project.lines.map((line) => line.title)).toContain(
      "Glaze the importer",
    );
    expect(page?.builder).toMatchObject({
      name: "ANA",
      handle: "ana",
      bio: null,
      contact: null,
      place: null,
    });
    // The owner's own read is as before.
    const own = await readProjectPage(db, "ana", id, "ana", NOW);
    expect(own?.isOwner).toBe(true);
    expect(own?.role).toBe("owner");
    expect(own?.builder.bio).toBe("Builds things.");
  });

  it("gives someone who isn't on it, or a visitor, nothing", async () => {
    const { db, id } = await teamProject();
    expect(await readProjectsYouAreOn(db, "cy", NOW)).toEqual([]);
    expect(await readProjectPage(db, "ana", id, "cy", NOW)).toBeNull();
    expect(await readProjectPage(db, "ana", id, null, NOW)).toBeNull();
    // Under the wrong owner's handle it is nobody's page.
    expect(await readProjectPage(db, "bo", id, "bo", NOW)).toBeNull();
  });

  it("takes it away the moment a teammate leaves the team", async () => {
    const { db, id } = await teamProject();
    await syncTeamAccess(db, id, new Set(["ana"]), NOW);
    expect(await readProjectsYouAreOn(db, "bo", NOW)).toEqual([]);
    expect(await readProjectPage(db, "ana", id, "bo", NOW)).toBeNull();
  });

  it("takes it away when its owner takes it out of the team", async () => {
    const { db, id } = await teamProject();
    expect(
      await unlinkProjectFromTeam(db, ana, id, "t1", { teamOwner: false }),
    ).toBe(true);
    expect(await readProjectsYouAreOn(db, "bo", NOW)).toEqual([]);
    expect(await readProjectPage(db, "ana", id, "bo", NOW)).toBeNull();
  });

  it("takes it away when its owner deletes it", async () => {
    const { db, id } = await teamProject();
    await deleteProject(db, ana, id);
    expect(await readProjectsYouAreOn(db, "bo", NOW)).toEqual([]);
    expect(await readProjectPage(db, "ana", id, "bo", NOW)).toBeNull();
  });

  it("lists one its owners added someone to as a viewer, with that role", async () => {
    const { db, id } = await teamProject();
    await changeProjectMembers(db, ana, id, { add: { cy: "viewer" } }, NOW);
    const [kiln] = await readProjectsYouAreOn(db, "cy", NOW);
    expect(kiln?.role).toBe("viewer");
    expect((await readProjectPage(db, "ana", id, "cy", NOW))?.role).toBe(
      "viewer",
    );
  });
});
