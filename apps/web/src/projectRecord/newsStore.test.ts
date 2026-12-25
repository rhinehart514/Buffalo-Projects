// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

import type { ActorGrant } from "./core";
import { projectsWithNews } from "./newsStore";
import { createProject, personGrant, projectRef, recordEvents } from "./store";

import { createFirestoreFixture } from "@/test/firestoreFixture";

const BEFORE = new Date("2026-12-21T16:00:00.000Z");
const SINCE = "2026-12-21T17:00:00.000Z";
const AFTER = new Date("2026-12-21T17:00:30.000Z");

const ana = personGrant("ana");
const cy = personGrant("cy");

/** `count` of ana's projects, and one of cy's; all of them older than SINCE. */
async function projects(count: number) {
  const { db } = createFirestoreFixture();
  const made = async (name: string, by = ana) =>
    (
      await createProject(
        db,
        by,
        { name, line: "", status: "active", clientId: name },
        BEFORE,
      )
    ).id;
  const ids: string[] = [];
  for (let n = 0; n < count; n += 1) {
    ids.push(await made(`Kiln ${n}`));
  }
  const theirs = await made("Theirs", cy);
  /** One record on a project, through the same write every reader uses. */
  const record = (id: string, title: string, by: ActorGrant = ana) =>
    recordEvents(db, by, id, [{ clientId: title, kind: "note", title }], AFTER);
  const group = vi.spyOn(db, "collectionGroup");
  const getAll = vi.spyOn(db, "getAll");
  const collection = vi.spyOn(db, "collection");
  /** Reads since the last call: queries across projects, batches, single projects. */
  const reads = () => {
    const seen = {
      group: group.mock.calls.length,
      batches: getAll.mock.calls.length,
      projects: collection.mock.calls.length,
    };
    [group, getAll, collection].forEach((spy) => spy.mockClear());
    return seen;
  };
  reads();
  return { db, ids, theirs, record, group, reads };
}

describe("whether anything arrived on your projects", () => {
  it("answers no for fifty projects with one query and no project read", async () => {
    const { db, ids, reads } = await projects(50);
    expect(await projectsWithNews(db, ana, ids, SINCE)).toEqual([]);
    expect(reads()).toEqual({ group: 1, batches: 0, projects: 0 });
  });

  it("asks each of your own projects once anything was recorded anywhere", async () => {
    const { db, ids, record, reads } = await projects(5);
    await record(ids[3]!, "Shipped");
    reads();
    expect(await projectsWithNews(db, ana, ids, SINCE)).toEqual([ids[3]]);
    // One question to the site, one batch of projects, one look at each.
    expect(reads().group).toBe(1);
  });

  it("does the same work whether or not a project you can't read moved", async () => {
    const quiet = await projects(2);
    const other = await createProject(
      quiet.db,
      cy,
      { name: "Other", line: "", status: "active", clientId: "other" },
      BEFORE,
    );
    await quiet.record(other.id, "Elsewhere", cy);
    const moved = await projects(2);
    await moved.record(moved.theirs, "Private", cy);
    const work = async (run: typeof quiet) => {
      run.reads();
      const asked = [...run.ids, run.theirs];
      expect(await projectsWithNews(run.db, ana, asked, SINCE)).toEqual([]);
      return run.reads();
    };
    expect(await work(moved)).toEqual(await work(quiet));
  });

  it("never names a project the person can't read", async () => {
    const { db, ids, theirs, record } = await projects(2);
    await record(theirs, "Private", cy);
    const asked = [...ids, theirs, "gone"];
    expect(await projectsWithNews(db, ana, asked, SINCE)).toEqual([]);
    expect(await projectsWithNews(db, cy, asked, SINCE)).toEqual([theirs]);
  });

  it("tells a teammate as soon as it tells the owner", async () => {
    const { db, theirs, record } = await projects(1);
    await projectRef(db, theirs).update({
      members: { cy: "owner", ana: "viewer" },
      memberIds: ["cy", "ana"],
    });
    await record(theirs, "Shared", cy);
    expect(await projectsWithNews(db, ana, [theirs], SINCE)).toEqual([theirs]);
  });

  it("misses nothing of yours when the whole site was busy", async () => {
    const { db, ids, theirs, record } = await projects(3);
    for (let n = 0; n < 9; n += 1) {
      await record(theirs, `Busy ${n}`, cy);
    }
    expect(await projectsWithNews(db, ana, ids, SINCE)).toEqual([]);
    await record(ids[2]!, "Shipped");
    expect(await projectsWithNews(db, ana, [...ids, theirs], SINCE)).toEqual([
      ids[2],
    ]);
  });

  it("asks each project when the index isn't there; any other failure is one", async () => {
    const { db, ids, record, group } = await projects(3);
    await record(ids[1]!, "Shipped");
    const failing = (code: number) =>
      group.mockImplementation(() => {
        throw Object.assign(new Error("failed"), { code });
      });
    failing(9);
    expect(await projectsWithNews(db, ana, ids, SINCE)).toEqual([ids[1]]);
    failing(14);
    await expect(projectsWithNews(db, ana, ids, SINCE)).rejects.toThrow(
      "failed",
    );
  });
});
