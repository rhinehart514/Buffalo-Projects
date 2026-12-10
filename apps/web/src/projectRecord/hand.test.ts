import type { Firestore } from "firebase-admin/firestore";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { finishItem, handItem, handTask } from "./hand";
import {
  changeProjectMembers,
  createProject,
  mintAgentKey,
  personGrant,
  readBrief,
  verifyAgentKey,
} from "./store";

import { createFirestoreFixture } from "@/test/firestoreFixture";

const T0 = new Date("2026-12-10T15:00:00.000Z");
const ana = personGrant("ana");
const ben = personGrant("ben");
const carl = personGrant("carl");

async function shared(db: Firestore) {
  const created = await createProject(
    db,
    ana,
    { name: "rentcheck", line: "", status: "active" },
    T0,
  );
  await changeProjectMembers(
    db,
    ana,
    created.id,
    { add: { ben: "owner" } },
    T0,
  );
  return created.id;
}

async function open(db: Firestore, projectId: string) {
  return (await readBrief(db, ana, projectId, T0)).openLoops;
}

beforeEach(() => {
  vi.stubEnv("PROJECT_RECORD_BUILDER_IDS", "ana,ben,carl");
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("handing work from the board", () => {
  it("says a task in a person's words and hands it to a teammate", async () => {
    const { db } = createFirestoreFixture();
    const id = await shared(db);
    const loopId = await handTask(db, ana, id, "Draft the answers", "ben", T0);
    const loop = (await open(db, id)).find((each) => each.id === loopId);
    expect(loop?.title).toBe("Draft the answers");
    expect(loop?.assignee?.holderId).toBe("ben");
  });

  it("hands an item on, then finishes it", async () => {
    const { db } = createFirestoreFixture();
    const id = await shared(db);
    const loopId = await handTask(db, ana, id, "Call the landlord", "ana", T0);
    await handItem(db, ana, id, loopId, "ben", T0);
    expect(
      (await open(db, id)).find((each) => each.id === loopId)?.assignee
        ?.holderId,
    ).toBe("ben");
    await finishItem(db, ben, id, loopId, T0);
    expect((await open(db, id)).some((each) => each.id === loopId)).toBe(false);
  });

  it("never hands to someone who isn't on the project", async () => {
    const { db } = createFirestoreFixture();
    const id = await shared(db);
    await expect(
      handTask(db, ana, id, "Draft the answers", "carl", T0),
    ).rejects.toThrow();
  });

  it("refuses someone who isn't on the project", async () => {
    const { db } = createFirestoreFixture();
    const id = await shared(db);
    await expect(
      handTask(db, carl, id, "Draft the answers", "ana", T0),
    ).rejects.toThrow();
    const loopId = await handTask(db, ana, id, "Call the landlord", "ana", T0);
    await expect(finishItem(db, carl, id, loopId, T0)).rejects.toThrow();
  });

  it("leaves handing to people, not agents", async () => {
    const { db } = createFirestoreFixture();
    const id = await shared(db);
    const { token } = await mintAgentKey(
      db,
      "ana",
      { label: "koda", scopes: ["read", "record", "loops"], projectIds: null },
      T0,
    );
    const koda = await verifyAgentKey(db, token, T0);
    expect(koda).not.toBeNull();
    if (koda) {
      await expect(
        handTask(db, koda, id, "Draft the answers", "ben", T0),
      ).rejects.toThrow("Only a person hands work here");
    }
  });
});
