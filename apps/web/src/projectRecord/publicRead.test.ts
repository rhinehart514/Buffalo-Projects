import type { Firestore } from "firebase-admin/firestore";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { projectRef, RECORD_COLLECTIONS } from "./collectionsStore";
import type { ActorGrant } from "./core";
import {
  listPublicBuilders,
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
import {
  attachSource,
  createProject,
  deleteProject,
  personGrant,
  recordEvents,
  setPublished,
  updateProject,
  loadProject,
  writeSourceFacts,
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
  await projectRef(db, project.id)
    .collection(RECORD_COLLECTIONS.events)
    .doc(commit!.id)
    .update({ data: { picture: "https://example.test/og.png" } });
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
  beforeEach(() => {
    vi.stubEnv("PUBLIC_PROFILES_OPEN", "true");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("shows a visitor public projects and published lines only, never email", async () => {
    const { db } = createFirestoreFixture();
    await seedBuilder(db, "ana", "ana");
    const shown = await seedProject(db, "ana", "lamp", { public: true });
    await seedProject(db, "ana", "secret");

    const page = await readBuilderPage(db, "ana", null, NOW);
    if (!page || "movedTo" in page) {
      throw new Error("expected a page");
    }
    expect(page.isOwner).toBe(false);
    expect(page.privacy).toBeNull();
    expect(page.projects.map((p) => p.id)).toEqual([shown.id]);
    const [project] = page.projects;
    expect(project!.stage).toBe("live");
    expect(project!.picture).toBe("https://example.test/og.png");
    expect(project!.lines.map((l) => l.title)).toEqual(["v1.0.0"]);
    expect(project!.lines[0]).toMatchObject({
      sourced: true,
      published: true,
      checkedAt: T0.toISOString(),
      url: "https://github.com/ana/lamp",
    });
    expect(project!.facts).toEqual([
      expect.objectContaining({ name: "stars", value: "12", sourced: true }),
    ]);
    expect(project!.sources).toEqual([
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
    await projectRef(db, shown.id)
      .collection(RECORD_COLLECTIONS.events)
      .doc(shown.commitId)
      .update({ data: {} });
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

    const page = await readProjectPage(db, "ana", shown.id, null, NOW);
    expect(page?.project.picture).toBe("https://example.test/readme.png");
    expect(page?.project.facts).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          name: "language",
          value: "TypeScript",
          url: "https://github.com/ana/lamp",
          sourced: true,
          published: true,
        }),
      ]),
    );
  });

  it("opens a private project only by its owner's link, and the link stops when turned off or deleted", async () => {
    vi.stubEnv("PUBLIC_PROFILES_OPEN", "false");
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

  it("answers a retired handle with where the builder went", async () => {
    const { db } = createFirestoreFixture();
    await seedBuilder(db, "ana", "ana-new");
    await db
      .collection("handleIndex")
      .doc("ana-old")
      .set({ uid: "ana", retiredAt: "2026-11-01" });
    expect(await readBuilderPage(db, "ana-old", null, NOW)).toEqual({
      movedTo: "ana-new",
    });
    await db.collection("builders").doc("ana").set({
      name: "Ana",
      handle: "ana-new",
      privacy: "private",
    });
    expect(await readBuilderPage(db, "ana-old", null, NOW)).toBeNull();
  });

  it("keeps everything closed to visitors while public profiles are closed", async () => {
    vi.stubEnv("PUBLIC_PROFILES_OPEN", "");
    const { db } = createFirestoreFixture();
    await seedBuilder(db, "ana", "ana");
    const { id } = await seedProject(db, "ana", "lamp", { public: true });
    expect(await readBuilderPage(db, "ana", null, NOW)).toBeNull();
    expect(await readProjectPage(db, "ana", id, null, NOW)).toBeNull();
    expect((await listPublicBuilders(db, { limit: 10 }, NOW)).builders).toEqual(
      [],
    );
    expect(await readProjectPage(db, "ana", id, "ana", NOW)).not.toBeNull();
  });

  it("lists public builders with a public project, newest sourced change first", async () => {
    const { db } = createFirestoreFixture();
    await seedBuilder(db, "ana", "ana");
    await seedBuilder(db, "ben", "ben");
    await seedBuilder(db, "cy", "cy", { privacy: "private" });
    await seedBuilder(db, "dee", "dee");
    await seedProject(db, "ana", "lamp", {
      public: true,
      commitAt: "2026-12-02T00:00:00.000Z",
    });
    await seedProject(db, "ben", "kiln", {
      public: true,
      commitAt: "2026-12-06T00:00:00.000Z",
    });
    await seedProject(db, "cy", "hidden", { public: true });
    await seedProject(db, "dee", "draft");

    const first = await listPublicBuilders(db, { limit: 1 }, NOW);
    expect(first.builders.map((b) => b.handle)).toEqual(["ben"]);
    expect(first.nextCursor).not.toBeNull();
    const second = await listPublicBuilders(
      db,
      { limit: 1, cursor: first.nextCursor! },
      NOW,
    );
    expect(second.builders.map((b) => b.handle)).toEqual(["ana"]);
    expect(second.nextCursor).toBeNull();
    expect(second.builders[0]!.projects[0]).toMatchObject({
      name: "lamp",
      stage: "live",
      path: expect.stringMatching(/^\/b\/ana\//u),
    });
  });

  it("drops a project switched private or deleted from every visitor read", async () => {
    const { db } = createFirestoreFixture();
    await seedBuilder(db, "ana", "ana");
    const { id } = await seedProject(db, "ana", "lamp", { public: true });
    expect(await readProjectPage(db, "ana", id, null, NOW)).not.toBeNull();

    const current = await loadProject(db, id);
    await updateProject(
      db,
      personGrant("ana"),
      id,
      { expectedRevision: current.revision, visibility: "private" },
      NOW,
    );
    expect(await readProjectPage(db, "ana", id, null, NOW)).toBeNull();
    const page = await readBuilderPage(db, "ana", null, NOW);
    expect(page && !("movedTo" in page) ? page.projects : null).toEqual([]);
    expect((await listPublicBuilders(db, { limit: 10 }, NOW)).builders).toEqual(
      [],
    );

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
