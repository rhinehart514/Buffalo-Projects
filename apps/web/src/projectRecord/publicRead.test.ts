import type { Firestore } from "firebase-admin/firestore";
import { describe, expect, it, vi } from "vitest";

import { projectRef, RECORD_COLLECTIONS } from "./collectionsStore";
import type { ActorGrant } from "./core";
import { evidenceWriter } from "./evidenceStore";
import {
  pastProjectsShown,
  PROJECTS_SHOWN,
  readBuilderPage,
  readContact,
  readProjectPage,
  readSharedProject,
} from "./publicRead";
import {
  projectForShareLink,
  turnOffShareLink,
  turnOnShareLink,
} from "./shareLinks";
import { writeSourceFacts } from "./sourceReadStore";
import {
  attachSource,
  createProject,
  deleteProject,
  personGrant,
  recordEvents,
  setPublished,
  updateProject,
} from "./store";

import { createFirestoreFixture } from "@/test/firestoreFixture";

const T0 = new Date("2026-12-07T15:00:00.000Z");
const NOW = new Date("2026-12-08T15:00:00.000Z");

async function seedBuilder(
  db: Firestore,
  uid: string,
  handle: string,
  extra: { privacy?: "public" | "private" } = {},
) {
  // Signed in with GitHub: repositories under their login are theirs.
  await db.collection("users").doc(uid).set({ githubLogin: handle });
  await db
    .collection("builders")
    .doc(uid)
    .set({
      name: handle.toUpperCase(),
      handle,
      email: `${handle}@example.test`,
      privacy: "public",
      bio: "Builds things.",
      ...extra,
    });
  await db.collection("handleIndex").doc(handle).set({ uid });
}

function sourceGrant(
  uid: string,
  projectId: string,
  sourceId: string,
): ActorGrant {
  return {
    actor: { kind: "source", sourceId, adapter: "github" },
    principalId: uid,
    scopes: ["read", "record"],
    projectIds: [projectId],
  };
}

async function changeEvent(
  db: Firestore,
  projectId: string,
  eventId: string,
  change: { data: Record<string, string> },
) {
  const batch = db.batch();
  evidenceWriter(batch, db, projectId).update("events", eventId, change);
  await batch.commit();
}

async function seedProject(
  db: Firestore,
  uid: string,
  name: string,
  options: { public?: boolean; commitAt?: string } = {},
) {
  const grant = personGrant(uid);
  const project = await createProject(
    db,
    grant,
    { name, line: `${name} does one thing.`, status: "active" },
    T0,
  );
  const source = await attachSource(
    db,
    grant,
    project.id,
    {
      kind: "repo",
      ref: `https://github.com/${uid}/${name}`,
      countsPublicly: true,
    },
    T0,
  );
  const at = options.commitAt ?? "2026-12-05T12:00:00.000Z";
  const [commit, release, stars] = await recordEvents(
    db,
    sourceGrant(uid, project.id, source.id),
    project.id,
    [
      {
        clientId: `commit-${name}`,
        kind: "commit",
        title: "Add the importer",
        at,
        sourceId: source.id,
        url: `https://github.com/${uid}/${name}/commit/abc`,
      },
      {
        clientId: `release-${name}`,
        kind: "release",
        title: "v1.0.0",
        at,
        sourceId: source.id,
      },
      {
        clientId: `stars-${name}`,
        kind: "measure",
        title: "Stars",
        at,
        sourceId: source.id,
        data: { name: "stars", value: 12, unit: "" },
      },
    ],
    T0,
  );
  // No event kind's data holds a picture yet; the reader takes one from any
  // event a source itself wrote, so plant it where the reader will look.
  await changeEvent(db, project.id, commit!.id, {
    data: { picture: "https://example.test/og.png" },
  });
  await setPublished(db, grant, project.id, [release!.id, stars!.id], true, T0);
  if (options.public) {
    await updateProject(
      db,
      grant,
      project.id,
      { expectedRevision: project.revision, visibility: "public" },
      T0,
    );
  }
  return { id: project.id, commitId: commit!.id };
}

describe("publicRead", () => {
  it("serves no builder page or project to a visitor, even ones marked public", async () => {
    const { db } = createFirestoreFixture();
    await seedBuilder(db, "ana", "ana", { privacy: "public" });
    const shown = await seedProject(db, "ana", "lamp", { public: true });

    expect(await readBuilderPage(db, "ana", null, NOW)).toBeNull();
    expect(await readBuilderPage(db, "ana", "ben", NOW)).toBeNull();
    expect(await readProjectPage(db, "ana", shown.id, null, NOW)).toBeNull();
    expect(await readProjectPage(db, "ana", shown.id, "ben", NOW)).toBeNull();
  });

  it("reads the owner a project's stage, picture and sources, never email", async () => {
    const { db } = createFirestoreFixture();
    await seedBuilder(db, "ana", "ana");
    const shown = await seedProject(db, "ana", "lamp", { public: true });

    const page = await readProjectPage(db, "ana", shown.id, "ana", NOW);
    expect(page?.isOwner).toBe(true);
    expect(page?.project.stage).toBe("live");
    expect(page?.project.picture).toBe("https://example.test/og.png");
    expect(page?.project.sources).toEqual([
      {
        kind: "repo",
        label: expect.any(String),
        url: "https://github.com/ana/lamp",
      },
    ]);
    expect(JSON.stringify(page)).not.toContain("@example.test");
    expect(JSON.stringify(page)).not.toContain("memberIds");
  });

  it("shows what a public source said in words, and its picture when no event carries one", async () => {
    const { db } = createFirestoreFixture();
    await seedBuilder(db, "ana", "ana");
    const shown = await seedProject(db, "ana", "lamp", { public: true });
    await changeEvent(db, shown.id, shown.commitId, { data: {} });
    const sources = await projectRef(db, shown.id)
      .collection(RECORD_COLLECTIONS.sources)
      .get();
    const sourceId = sources.docs[0]!.id;
    await writeSourceFacts(db, personGrant("ana"), shown.id, {
      sourceId,
      kind: "repo",
      readAt: T0.toISOString(),
      lines: [
        {
          name: "language",
          text: "TypeScript",
          source: "https://github.com/ana/lamp",
        },
      ],
      picture: {
        url: "https://example.test/readme.png",
        source: "https://github.com/ana/lamp",
      },
      values: {},
    });

    const page = await readProjectPage(db, "ana", shown.id, "ana", NOW);
    expect(page?.project.picture).toBe("https://example.test/readme.png");
    expect(page?.project.facts).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          name: "language",
          value: "TypeScript",
          url: "https://github.com/ana/lamp",
          sourced: true,
        }),
      ]),
    );
  });

  it("opens a private project only by its owner's link, and the link stops when turned off or deleted", async () => {
    const { db } = createFirestoreFixture();
    await seedBuilder(db, "ana", "ana");
    await seedBuilder(db, "ben", "ben");
    const kept = await seedProject(db, "ana", "lamp");

    expect(await readProjectPage(db, "ana", kept.id, null, NOW)).toBeNull();
    await expect(
      turnOnShareLink(db, personGrant("ben"), kept.id, NOW),
    ).rejects.toThrow();

    const token = await turnOnShareLink(db, personGrant("ana"), kept.id, NOW);
    expect(await turnOnShareLink(db, personGrant("ana"), kept.id, NOW)).toBe(
      token,
    );
    const link = await projectForShareLink(db, token);
    expect(link).toEqual({ projectId: kept.id, ownerUid: "ana" });
    const shared = await readSharedProject(db, link!, NOW);
    expect(shared?.project.id).toBe(kept.id);
    expect(shared?.isOwner).toBe(false);
    expect(JSON.stringify(shared)).not.toContain("@example.test");

    await expect(
      turnOffShareLink(db, personGrant("ben"), kept.id),
    ).rejects.toThrow();
    await turnOffShareLink(db, personGrant("ana"), kept.id);
    expect(await projectForShareLink(db, token)).toBeNull();
    expect(await projectForShareLink(db, "not-a-token")).toBeNull();

    const again = await turnOnShareLink(db, personGrant("ana"), kept.id, NOW);
    expect(again).not.toBe(token);
    await deleteProject(db, personGrant("ana"), kept.id);
    expect(await projectForShareLink(db, again)).toBeNull();
  });

  it("says when someone is on more projects than one page reads", async () => {
    const { db } = createFirestoreFixture();
    const on = (id: string) =>
      db
        .collection(RECORD_COLLECTIONS.projects)
        .doc(id)
        .set({ memberIds: ["ana"], members: { ana: "owner" } });
    for (let i = 0; i < PROJECTS_SHOWN; i += 1) {
      await on(`p${i}`);
    }
    expect(await pastProjectsShown(db, "ana")).toBe(false);
    await on("one-more");
    expect(await pastProjectsShown(db, "ana")).toBe(true);
    expect(await pastProjectsShown(db, "ben")).toBe(false);
  });

  it("counts no project left without an owner, which no page shows", async () => {
    const { db } = createFirestoreFixture();
    const on = (id: string, role: "owner" | "contributor") =>
      db
        .collection(RECORD_COLLECTIONS.projects)
        .doc(id)
        .set({ memberIds: ["ana"], members: { ana: role } });
    for (let i = 0; i < PROJECTS_SHOWN; i += 1) {
      await on(`p${i}`, "owner");
    }
    await on("left-behind", "contributor");
    expect(await pastProjectsShown(db, "ana")).toBe(false);
    await on("one-more", "owner");
    expect(await pastProjectsShown(db, "ana")).toBe(true);
  });

  it("still answers when counting fails, so the list itself loads", async () => {
    const { db } = createFirestoreFixture();
    vi.spyOn(db, "collection").mockImplementation(() => {
      throw new Error("Count unavailable");
    });
    expect(await pastProjectsShown(db, "ana")).toBe(false);
  });

  it("shows the owner every project and line, marked as theirs", async () => {
    const { db } = createFirestoreFixture();
    await seedBuilder(db, "ana", "ana", { privacy: "private" });
    await seedProject(db, "ana", "lamp", { public: true });
    const hidden = await seedProject(db, "ana", "secret");

    expect(await readBuilderPage(db, "ana", null, NOW)).toBeNull();
    const page = await readBuilderPage(db, "ana", "ana", NOW);
    if (!page || "movedTo" in page) {
      throw new Error("expected a page");
    }
    expect(page.isOwner).toBe(true);
    expect(page.privacy).toBe("private");
    expect(page.projects).toHaveLength(2);
    const secret = page.projects.find((p) => p.id === hidden.id)!;
    expect(secret.visibility).toBe("private");
    expect(secret.lines.map((l) => l.title)).toContain("Add the importer");
    expect(secret.lines.find((l) => l.kind === "commit")!.published).toBe(
      false,
    );
    expect(JSON.stringify(page)).not.toContain("@example.test");

    const project = await readProjectPage(db, "ana", hidden.id, "ana", NOW);
    expect(project?.isOwner).toBe(true);
    expect(await readProjectPage(db, "ana", hidden.id, "ben", NOW)).toBeNull();
  });

  it("answers the owner's retired handle with where they went, and a visitor with nothing", async () => {
    const { db } = createFirestoreFixture();
    await seedBuilder(db, "ana", "ana-new");
    await db
      .collection("handleIndex")
      .doc("ana-old")
      .set({ uid: "ana", retiredAt: "2026-11-01" });
    expect(await readBuilderPage(db, "ana-old", "ana", NOW)).toEqual({
      movedTo: "ana-new",
    });
    expect(await readBuilderPage(db, "ana-old", null, NOW)).toBeNull();
  });

  it("drops a deleted project from the owner's read", async () => {
    const { db } = createFirestoreFixture();
    await seedBuilder(db, "ana", "ana");
    const { id } = await seedProject(db, "ana", "lamp");
    expect(await readProjectPage(db, "ana", id, "ana", NOW)).not.toBeNull();

    await projectRef(db, id).delete();
    expect(await readProjectPage(db, "ana", id, "ana", NOW)).toBeNull();
  });

  it("reads only an https or mailto contact the builder chose", () => {
    expect(
      readContact({ contact: { kind: "site", url: "https://ana.dev" } }),
    ).toEqual({
      kind: "site",
      url: "https://ana.dev/",
    });
    expect(
      readContact({ contact: { kind: "email", url: "ana@ana.dev" } }),
    ).toEqual({
      kind: "email",
      url: "mailto:ana@ana.dev",
    });
    expect(
      readContact({ contact: { kind: "social", url: "javascript:alert(1)" } }),
    ).toBeNull();
    expect(readContact(undefined)).toBeNull();
  });
});
