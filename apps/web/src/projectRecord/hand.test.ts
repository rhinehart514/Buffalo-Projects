import type { Firestore } from "firebase-admin/firestore";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { readProjectBoard, sayNext, takeProgram } from "./board";
import { finishItem, handItem, handTask } from "./hand";
import {
  changeProjectMembers,
  createProject,
  mintAgentKey,
  personGrant,
  readBrief,
  recordEvents,
  verifyAgentKey,
} from "./store";

import { listOpenFunding } from "@/funding/catalog";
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

describe("the board past the brief's recent window", () => {
  it("lets one teammate take a program, not two", async () => {
    const { db } = createFirestoreFixture();
    const id = await shared(db);
    const program = listOpenFunding("2026-12-10")[0];
    expect(program).toBeDefined();
    if (!program) {
      return;
    }
    const mine = await takeProgram(db, ana, id, program.id, T0);
    expect(await takeProgram(db, ana, id, program.id, T0)).toBe(mine);
    await expect(takeProgram(db, ben, id, program.id, T0)).rejects.toThrow(
      "Someone on the project already took it",
    );
    const applying = (await open(db, id)).filter((loop) =>
      loop.title.endsWith(program.name),
    );
    expect(applying.map((loop) => loop.id)).toEqual([mine]);
  });

  it("opens the program again once the taken item is finished", async () => {
    const { db } = createFirestoreFixture();
    const id = await shared(db);
    const program = listOpenFunding("2026-12-10")[0];
    if (!program) {
      return;
    }
    const first = await takeProgram(db, ana, id, program.id, T0);
    await finishItem(db, ana, id, first, T0);
    const second = await takeProgram(db, ben, id, program.id, T0);
    expect(second).not.toBe(first);
  });

  it("keeps a person's Next and the week's count after 200 newer events", async () => {
    const { db } = createFirestoreFixture();
    const id = await shared(db);
    const earlier = new Date(T0.getTime() - 60 * 60_000);
    await sayNext(db, ana, id, "Ship the ledger export", earlier);
    for (let batch = 0; batch < 5; batch += 1) {
      await recordEvents(
        db,
        ben,
        id,
        Array.from({ length: 50 }, (_, index) => ({
          clientId: `note-${batch}-${index}`,
          kind: "note" as const,
          title: `Note ${batch}-${index}`,
        })),
        T0,
      );
    }
    const board = await readProjectBoard(db, ana, id, T0);
    const you = board.lanes.find((lane) => lane.key === "ana");
    const teammate = board.lanes.find((lane) => lane.key === "ben");
    expect(you?.next?.text).toBe("Ship the ledger export");
    expect(teammate?.total).toBe(250);
  });
});
