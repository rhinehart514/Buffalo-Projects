// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import * as collections from "./collectionsStore";
import { readTeamProjects, releaseOwnerlessProjects } from "./teamLinksStore";

import { createFirestoreFixture } from "@/test/firestoreFixture";

const NOW = new Date("2026-12-14T17:00:00Z");

afterEach(() => vi.restoreAllMocks());

function linked() {
  const { db: firestore } = createFirestoreFixture();
  return {
    firestore,
    ref: firestore
      .collection(collections.RECORD_COLLECTIONS.teamLinks)
      .doc("p1"),
  };
}

describe("a project's place in a team", () => {
  it("survives a failed read: only a project that is really gone leaves its team", async () => {
    const { firestore, ref } = linked();
    await ref.set({
      projectId: "p1",
      teamId: "t1",
      linkedAt: NOW.toISOString(),
    });
    const read = vi
      .spyOn(collections, "findProject")
      .mockRejectedValue(
        Object.assign(new Error("deadline exceeded"), { code: 4 }),
      );
    await expect(
      readTeamProjects(firestore, "t1", new Set(["ana"]), NOW),
    ).rejects.toThrow("deadline exceeded");
    await expect(
      releaseOwnerlessProjects(firestore, "t1", new Set(["ana"])),
    ).rejects.toThrow("deadline exceeded");
    expect((await ref.get()).exists).toBe(true);

    // Read for real: there is no project p1.
    read.mockRestore();
    expect(
      await readTeamProjects(firestore, "t1", new Set(["ana"]), NOW),
    ).toEqual({ rows: [], released: ["p1"] });
    expect((await ref.get()).exists).toBe(false);
  });
});
