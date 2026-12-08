import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { badgeMarkdown, createBadgeHandler, stageBadge } from "../badge";

import { readProjectPage } from "@/projectRecord/publicRead";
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
  seed("builders/u1", { name: "Ana", handle: "ana", privacy: "public" });
  seed("handleIndex/ana", { uid: "u1" });
  const project = await createProject(
    db,
    personGrant("u1"),
    { name: "Lamp", line: "", status: "active" },
    NOW,
  );
  const GET = createBadgeHandler((handle, id) =>
    readProjectPage(db, handle, id, null, NOW),
  );
  const get = () =>
    GET(new Request("https://x.test"), {
      params: Promise.resolve({ handle: "ana", project: project.id }),
    });
  const setVisibility = async (visibility: "public" | "private") => {
    const current = await loadProject(db, project.id);
    await updateProject(
      db,
      personGrant("u1"),
      project.id,
      { expectedRevision: current.revision, visibility },
      NOW,
    );
  };
  return { get, setVisibility };
}

describe("README badge", () => {
  beforeEach(() => vi.stubEnv("PUBLIC_PROFILES_OPEN", "true"));
  afterEach(() => vi.unstubAllEnvs());

  it("draws Stage on the left and its value on the right", () => {
    const svg = stageBadge("live");
    expect(svg).toContain(">Stage</text>");
    expect(svg).toContain(">Live</text>");
    expect(svg).toContain("Stage: Live on Buffalo Projects");
    expect(badgeMarkdown("https://buffaloprojects.com/b/ana/p1")).toBe(
      "[![Buffalo Projects](https://buffaloprojects.com/b/ana/p1/badge.svg)](https://buffaloprojects.com/b/ana/p1)",
    );
  });

  it("serves a public project's badge cached an hour, and 404s once private", async () => {
    const { get, setVisibility } = await setup();
    expect((await get()).status).toBe(404);

    await setVisibility("public");
    const response = await get();
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toContain("image/svg+xml");
    expect(response.headers.get("Cache-Control")).toContain("max-age=3600");
    expect(await response.text()).toContain(">Idea</text>");

    await setVisibility("private");
    expect((await get()).status).toBe(404);
  });

  it("404s while public profiles are closed", async () => {
    const { get, setVisibility } = await setup();
    await setVisibility("public");
    vi.stubEnv("PUBLIC_PROFILES_OPEN", "");
    expect((await get()).status).toBe(404);
  });
});
