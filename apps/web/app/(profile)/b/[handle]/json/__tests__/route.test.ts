import type { Firestore } from "firebase-admin/firestore";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createBuilderJsonHandler } from "../handler";

import { readBuilderPage } from "@/projectRecord/publicRead";
import {
  attachSource,
  createProject,
  loadProject,
  personGrant,
  recordEvents,
  setPublished,
  updateProject,
} from "@/projectRecord/store";
import { createFirestoreFixture } from "@/test/firestoreFixture";

const T0 = new Date("2026-12-07T15:00:00.000Z");
const params = { params: Promise.resolve({ handle: "jordan" }) };

async function seed(db: Firestore) {
  await db
    .collection("builders")
    .doc("u1")
    .set({
      name: "Jordan",
      handle: "jordan",
      email: "jordan@private.test",
      privacy: "public",
      bio: "Makes kilns talk.",
      socialLinks: { github: "https://github.com/jordan" },
    });
  await db.collection("handleIndex").doc("jordan").set({ uid: "u1" });
  const grant = personGrant("u1");
  const project = await createProject(
    db,
    grant,
    { name: "Kiln", line: "A kiln that texts you.", status: "active" },
    T0,
  );
  const source = await attachSource(
    db,
    grant,
    project.id,
    {
      kind: "repo",
      ref: "https://github.com/jordan/kiln",
      countsPublicly: true,
    },
    T0,
  );
  const [release, commit] = await recordEvents(
    db,
    {
      actor: { kind: "source", sourceId: source.id, adapter: "github" },
      principalId: "u1",
      scopes: ["read", "record"],
      projectIds: [project.id],
    },
    project.id,
    [
      { clientId: "r1", kind: "release", title: "v0.2.0", sourceId: source.id },
      {
        clientId: "c1",
        kind: "commit",
        title: "Private commit",
        sourceId: source.id,
      },
    ],
    T0,
  );
  await setPublished(
    db,
    grant,
    project.id,
    [release!.id, commit!.id],
    true,
    T0,
  );
  await updateProject(
    db,
    grant,
    project.id,
    { expectedRevision: project.revision, visibility: "public" },
    T0,
  );
  return project.id;
}

function handler(db: Firestore, viewer: string | null = null) {
  return createBuilderJsonHandler({
    read: (handle, viewerUid) => readBuilderPage(db, handle, viewerUid, T0),
    viewer: async () => viewer,
  });
}

describe("GET /b/[handle]/json", () => {
  beforeEach(() => vi.stubEnv("PUBLIC_PROFILES_OPEN", "true"));
  afterEach(() => vi.unstubAllEnvs());

  it("serves the public record as data with sourced lines and JSON-LD", async () => {
    const { db } = createFirestoreFixture();
    const id = await seed(db);
    const response = await handler(db)(
      new Request("https://buffalo.test/b/jordan/json"),
      params,
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toContain("public");
    const body = await response.json();
    expect(body.mainEntity).toMatchObject({
      "@type": "Person",
      name: "Jordan",
    });
    expect(body.hasPart[0]).toMatchObject({
      "@type": "SoftwareSourceCode",
      codeRepository: "https://github.com/jordan/kiln",
    });
    expect(body.projects).toHaveLength(1);
    expect(body.projects[0]).toMatchObject({
      id,
      stage: "live",
      badgeUrl: expect.stringMatching(/\/badge\.svg$/u),
    });
    // A commit is never publishable, so it stays off even when asked.
    expect(
      body.projects[0].lines.map((l: { title: string }) => l.title),
    ).toEqual(["v0.2.0"]);
    expect(body.projects[0].lines[0]).toMatchObject({
      url: "https://github.com/jordan/kiln",
      checkedAt: T0.toISOString(),
      sourced: true,
    });
    expect(JSON.stringify(body)).not.toContain("private.test");
    expect(body.isOwner).toBeUndefined();
  });

  it("drops a project switched private and 404s a private builder", async () => {
    const { db } = createFirestoreFixture();
    const id = await seed(db);
    const project = await loadProject(db, id);
    await updateProject(
      db,
      personGrant("u1"),
      id,
      { expectedRevision: project.revision, visibility: "private" },
      T0,
    );
    const body = await (
      await handler(db)(
        new Request("https://buffalo.test/b/jordan/json"),
        params,
      )
    ).json();
    expect(body.projects).toEqual([]);

    const owner = await handler(db, "u1")(
      new Request("https://buffalo.test/b/jordan/json", {
        headers: { Authorization: "Bearer t" },
      }),
      params,
    );
    const ownerBody = await owner.json();
    expect(ownerBody.isOwner).toBe(true);
    expect(
      ownerBody.projects[0].lines.map((l: { title: string }) => l.title),
    ).toContain("Private commit");
    expect(owner.headers.get("Cache-Control")).toBe("private, no-store");

    await db.collection("builders").doc("u1").update({ privacy: "private" });
    const hidden = await handler(db)(
      new Request("https://buffalo.test/b/jordan/json"),
      params,
    );
    expect(hidden.status).toBe(404);
  });

  it("redirects a retired handle to the builder's new JSON", async () => {
    const { db } = createFirestoreFixture();
    await seed(db);
    await db
      .collection("handleIndex")
      .doc("old")
      .set({ uid: "u1", retiredAt: "2026-11-01" });
    const response = await handler(db)(
      new Request("https://buffalo.test/b/old/json"),
      { params: Promise.resolve({ handle: "old" }) },
    );
    expect(response.status).toBe(308);
    expect(response.headers.get("Location")).toBe(
      "https://buffaloprojects.com/b/jordan/json",
    );
  });
});
