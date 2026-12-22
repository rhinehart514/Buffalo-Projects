// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import * as addable from "@/listings/resolve";
import type { AroundItem } from "@/listings/item";
import { ADDED_MAX, picksOf, withPicks } from "./added";
import {
  addedNow,
  addToProject,
  readAdded,
  takeOffProject,
} from "./addedStore";
import { RECORD_COLLECTIONS } from "./collectionsStore";
import { createProject, deleteProject, personGrant, projectRef } from "./store";

import { createFirestoreFixture } from "@/test/firestoreFixture";

const NOW = new Date("2026-12-21T17:00:00Z");
const TODAY = "2026-12-21";

const item = (over: Partial<AroundItem> = {}): AroundItem => ({
  path: "/funding/reach",
  kind: "funding",
  title: "Reach",
  organization: "Fixture Fund",
  date: "2027-01-15",
  detail: "Up to $5,000",
  ...over,
});
const night = item({
  path: "/events/night",
  kind: "event",
  title: "Night",
  date: "2027-01-05",
  detail: null,
});

afterEach(() => vi.restoreAllMocks());

async function project(listed: readonly AroundItem[] = [item(), night]) {
  const { db } = createFirestoreFixture();
  const resolve = vi
    .spyOn(addable, "resolveListing")
    .mockImplementation(
      async (paths) =>
        new Map(
          listed
            .filter((each) => paths.includes(each.path))
            .map((each) => [each.path, each]),
        ),
    );
  const ana = personGrant("ana");
  const { id } = await createProject(
    db,
    ana,
    { name: "Kiln", line: "", status: "active", clientId: "kiln" },
    NOW,
  );
  const join = (role: "viewer" | "contributor", uid: string) =>
    projectRef(db, id).update({
      members: { ana: "owner", [uid]: role },
      memberIds: ["ana", uid],
    });
  return { db, id, ana, join, resolve };
}

describe("what a project's people add to it", () => {
  it("keeps each page once, soonest first, and everyone on it reads the same", async () => {
    const { db, id, ana, join } = await project();
    await join("contributor", "bo");
    await addToProject(db, ana, id, "/funding/reach", NOW);
    await addToProject(db, personGrant("bo"), id, "/events/night", NOW);
    await addToProject(db, ana, id, "/events/night", NOW);
    const read = await readAdded(db, personGrant("bo"), id, NOW);
    expect(read.map((each) => each.title)).toEqual(["Night", "Reach"]);
    expect(await readAdded(db, ana, id, NOW)).toEqual(read);
    // The stored row names nobody.
    const rows = await projectRef(db, id)
      .collection(RECORD_COLLECTIONS.added)
      .get();
    expect(JSON.stringify(rows.docs.map((doc) => doc.data()))).not.toMatch(
      /ana|"bo"/u,
    );
  });

  it("is closed to anyone off the project, and a viewer only reads", async () => {
    const { db, id, ana, join } = await project();
    await addToProject(db, ana, id, "/funding/reach", NOW);
    const stranger = personGrant("cy");
    await expect(readAdded(db, stranger, id, NOW)).rejects.toThrow(
      "unavailable",
    );
    await expect(
      addToProject(db, stranger, id, "/events/night", NOW),
    ).rejects.toThrow("unavailable");
    await join("viewer", "cy");
    expect(await readAdded(db, stranger, id, NOW)).toHaveLength(1);
    await expect(
      addToProject(db, stranger, id, "/events/night", NOW),
    ).rejects.toThrow("Viewers can only read");
    await expect(
      takeOffProject(db, stranger, id, "/funding/reach"),
    ).rejects.toThrow("Viewers can only read");
  });

  it("refuses a page that is no longer listed", async () => {
    const { db, id, ana } = await project([]);
    await expect(
      addToProject(db, ana, id, "/jobs/closed", NOW),
    ).rejects.toThrow("no longer listed");
  });

  it("makes room from things whose day has passed, and only those", async () => {
    const { db, id, ana } = await project();
    const rows = projectRef(db, id).collection(RECORD_COLLECTIONS.added);
    const fill = (date: string) =>
      Promise.all(
        Array.from({ length: ADDED_MAX }, (_, n) =>
          rows.doc(`old-${n}`).set({
            ...item({ path: `/events/old-${n}`, kind: "event", date }),
            addedAt: NOW.toISOString(),
          }),
        ),
      );
    await fill("2027-01-02");
    await expect(
      addToProject(db, ana, id, "/funding/reach", NOW),
    ).rejects.toThrow("Take one off first");
    await fill("2026-12-20");
    await addToProject(db, ana, id, "/funding/reach", NOW);
    expect((await rows.get()).docs).toHaveLength(1);
  });

  it("goes when it is taken off, and with the project", async () => {
    const { db, id, ana } = await project();
    await addToProject(db, ana, id, "/funding/reach", NOW);
    await addToProject(db, ana, id, "/events/night", NOW);
    await takeOffProject(db, ana, id, "/events/night");
    expect(await readAdded(db, ana, id, NOW)).toHaveLength(1);
    await deleteProject(db, ana, id);
    const left = await projectRef(db, id)
      .collection(RECORD_COLLECTIONS.added)
      .get();
    expect(left.empty).toBe(true);
  });
});

describe("a row against its page now", () => {
  const stored = { ...item(), addedAt: NOW.toISOString() };
  it("reads the page's current facts and says when the date moved", () => {
    const now = item({ date: "2027-01-22", detail: "$10,000" });
    expect(addedNow(stored, now, TODAY)).toMatchObject({
      date: "2027-01-22",
      detail: "$10,000",
      state: "moved",
    });
  });
  it("a weekly night rolling to its next date hasn't moved", () => {
    const past = { ...stored, date: TODAY };
    expect(addedNow(past, item({ date: "2026-12-28" }), TODAY)?.state).toBe(
      "open",
    );
  });
  it("says a taken-down listing is gone, and drops one whose day has passed", () => {
    expect(addedNow(stored, null, TODAY)?.state).toBe("gone");
    expect(addedNow({ ...stored, date: "2026-12-20" }, null, TODAY)).toBeNull();
  });
});

describe("picks in a link", () => {
  it("carries pages through and drops anything else", () => {
    const href = withPicks("/projects?idea=bread", [
      "/jobs/baker-1",
      "/tuesdays",
    ]);
    expect(
      picksOf(new URL(href, "https://x.test").searchParams.get("with") ?? ""),
    ).toEqual(["/jobs/baker-1", "/tuesdays"]);
    expect(
      picksOf("https://evil.test/a,//evil.test,/jobs,/jobs/a,/jobs/a,/admin/x"),
    ).toEqual(["/jobs/a"]);
  });
});
