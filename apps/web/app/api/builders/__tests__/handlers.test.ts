import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createBuilderHandler, createDirectoryHandler } from "../handlers";

import {
  listPublicBuilders,
  readBuilderPage,
} from "@/projectRecord/publicRead";
import {
  createProject,
  loadProject,
  personGrant,
  updateProject,
} from "@/projectRecord/store";
import { createFirestoreFixture } from "@/test/firestoreFixture";

const NOW = new Date("2026-12-08T15:00:00.000Z");

async function setup() {
  const { db, seed } = createFirestoreFixture();
  seed("builders/u1", {
    name: "Ana",
    handle: "ana",
    email: "ana@private.test",
    privacy: "public",
  });
  seed("handleIndex/ana", { uid: "u1" });
  const project = await createProject(
    db,
    personGrant("u1"),
    { name: "Lamp", line: "A lamp.", status: "active" },
    NOW,
  );
  await updateProject(
    db,
    personGrant("u1"),
    project.id,
    { expectedRevision: project.revision, visibility: "public" },
    NOW,
  );
  const deps = {
    limit: async () => ({ allowed: true }),
    readBuilder: (handle: string) => readBuilderPage(db, handle, null, NOW),
    listBuilders: (opts: { limit: number; cursor?: string }) =>
      listPublicBuilders(db, opts, NOW),
  };
  return { db, id: project.id, deps };
}

const params = (handle: string) => ({ params: Promise.resolve({ handle }) });

describe("/api/builders", () => {
  beforeEach(() => vi.stubEnv("PUBLIC_PROFILES_OPEN", "true"));
  afterEach(() => vi.unstubAllEnvs());

  it("serves a public builder and their public projects, never email", async () => {
    const { deps, id } = await setup();
    const response = await createBuilderHandler(deps)(
      new Request("https://x.test/api/builders/ana"),
      params("ana"),
    );
    const body = await response.json();
    expect(body.builder.handle).toBe("ana");
    expect(body.projects.map((p: { id: string }) => p.id)).toEqual([id]);
    expect(JSON.stringify(body)).not.toContain("private.test");
  });

  it("lists the builder in the directory until the project goes private", async () => {
    const { db, deps, id } = await setup();
    const list = createDirectoryHandler(deps);
    const first = await (
      await list(new Request("https://x.test/api/builders/public"))
    ).json();
    expect(first.builders.map((b: { handle: string }) => b.handle)).toEqual([
      "ana",
    ]);
    expect(first.nextCursor).toBeNull();

    const project = await loadProject(db, id);
    await updateProject(
      db,
      personGrant("u1"),
      id,
      { expectedRevision: project.revision, visibility: "private" },
      NOW,
    );
    const after = await (
      await list(new Request("https://x.test/api/builders/public"))
    ).json();
    expect(after.builders).toEqual([]);
    const page = await (
      await createBuilderHandler(deps)(
        new Request("https://x.test/api/builders/ana"),
        params("ana"),
      )
    ).json();
    expect(page.projects).toEqual([]);
  });

  it("404s an unknown or private builder", async () => {
    const { deps } = await setup();
    const response = await createBuilderHandler(deps)(
      new Request("https://x.test/api/builders/nobody"),
      params("nobody"),
    );
    expect(response.status).toBe(404);
  });

  it("answers the rate limiter's refusal", async () => {
    const { deps } = await setup();
    const refused = new Response("slow down", { status: 429 });
    const response = await createDirectoryHandler({
      ...deps,
      limit: async () => ({ allowed: false, response: refused }),
    })(new Request("https://x.test/api/builders/public"));
    expect(response.status).toBe(429);
  });
});
