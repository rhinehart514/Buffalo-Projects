import type { Firestore } from "firebase-admin/firestore";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { authorize, RecordRuleBroken, type ActorGrant } from "./core";
import {
  attachSource,
  changeProjectMembers,
  createProject,
  leaveProjectRecords,
  loadProject,
  mintAgentKey,
  personGrant,
  readInbox,
  recordEvents,
  verifyAgentKey,
} from "./store";

import { createFirestoreFixture } from "@/test/firestoreFixture";

const T0 = new Date("2026-11-10T15:00:00.000Z");
const later = (days: number) => new Date(T0.getTime() + days * 86_400_000);

function recordFixture() {
  return createFirestoreFixture();
}

const ana = personGrant("ana");
const ben = personGrant("ben");

async function project(
  db: Firestore,
  name: string,
  members: Record<string, "owner" | "viewer"> = {},
) {
  const created = await createProject(
    db,
    ana,
    { name, line: "", status: "active" },
    T0,
  );
  if (Object.keys(members).length) {
    await changeProjectMembers(db, ana, created.id, { add: members }, T0);
  }
  return created.id;
}

async function key(
  db: Firestore,
  input: {
    scopes: ("read" | "record" | "loops")[];
    projectIds: string[] | null;
  },
  label = "koda",
): Promise<ActorGrant> {
  const { token } = await mintAgentKey(db, "ana", { label, ...input }, T0);
  return (await verifyAgentKey(db, token, T0))!;
}

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("resolving an item is closing it", () => {
  async function handedTask(db: Firestore) {
    const id = await project(db, "Shop", { ben: "owner" });
    const [opened] = await recordEvents(
      db,
      ana,
      id,
      [
        {
          clientId: "t1",
          kind: "task",
          title: "Fix the checkout",
          data: { assignee: { holderId: "ben", label: null } },
        },
      ],
      T0,
    );
    return { id, loopId: opened!.loopId! };
  }

  it("keeps an agent off a person's handed work", async () => {
    const { db } = recordFixture();
    const { id, loopId } = await handedTask(db);
    const koda = await key(db, {
      scopes: ["read", "record", "loops"],
      projectIds: null,
    });
    await expect(
      recordEvents(
        db,
        koda,
        id,
        [{ clientId: "n1", kind: "note", title: "Done", resolves: loopId }],
        later(1),
      ),
    ).rejects.toBeInstanceOf(RecordRuleBroken);
  });

  it("clears the handoff and tells whoever wrote it", async () => {
    const { db, values } = recordFixture();
    const { id, loopId } = await handedTask(db);
    expect(await readInbox(db, ben)).toHaveLength(1);

    await recordEvents(
      db,
      ben,
      id,
      [{ clientId: "n1", kind: "note", title: "Shipped", resolves: loopId }],
      later(1),
    );
    expect(await readInbox(db, ben)).toEqual([]);
    const news = [...values.values()].filter(
      (doc) => doc["kind"] === "came-back" && doc["loopId"] === loopId,
    );
    expect(news).toMatchObject([{ recipient: "p:ana" }]);
  });
});

describe("handoffs follow who is on the project", () => {
  it("drops what was handed to someone once they leave", async () => {
    const { db, values, seed } = recordFixture();
    const id = await project(db, "Shop", { ben: "owner" });
    await recordEvents(
      db,
      ana,
      id,
      [
        {
          clientId: "t1",
          kind: "task",
          title: "Fix the checkout",
          data: { assignee: { holderId: "ben", label: null } },
        },
      ],
      T0,
    );
    // A stale entry the store never cleaned, for a project ben isn't on.
    const elsewhere = await project(db, "Elsewhere");
    seed(`recordInbox/${elsewhere}_x`, {
      holderId: "ben",
      label: null,
      projectId: elsewhere,
      projectName: "Elsewhere",
      loopId: "x",
      kind: "task",
      title: "Not yours",
      severity: null,
      state: "open",
      assignedAt: T0.toISOString(),
    });
    expect((await readInbox(db, ben)).map((i) => i.projectId)).toEqual([id]);

    await changeProjectMembers(db, ana, id, { remove: ["ben"] }, later(1));
    expect(await readInbox(db, ben)).toEqual([]);
    expect(
      [...values.keys()].filter((path) =>
        path.startsWith(`recordInbox/${id}_`),
      ),
    ).toEqual([]);
  });
});

describe("when an account is deleted", () => {
  async function anasRecord() {
    const fixture = recordFixture();
    const { db, seed } = fixture;
    const alone = await project(db, "Alone");
    await attachSource(
      db,
      ana,
      alone,
      { kind: "site", ref: "https://alone.example", countsPublicly: false },
      T0,
    );
    const coOwned = await project(db, "Co-owned", { ben: "owner" });
    const watched = await project(db, "Watched", { ben: "viewer" });
    const { token } = await mintAgentKey(
      db,
      "ana",
      { label: "koda", scopes: ["read", "record"], projectIds: null },
      T0,
    );
    await recordEvents(
      db,
      ben,
      coOwned,
      [
        {
          clientId: "t1",
          kind: "task",
          title: "For koda",
          data: { assignee: { holderId: "ana", label: "koda" } },
        },
        {
          clientId: "t2",
          kind: "task",
          title: "For ben",
          data: { assignee: { holderId: "ben", label: null } },
        },
      ],
      T0,
    );
    seed("recordSignals/s1", { recipient: "p:ana", projectId: coOwned });
    seed("recordSignals/s2", { recipient: "p:ben", projectId: coOwned });
    return { ...fixture, alone, coOwned, watched, token };
  }

  it("revokes its keys, leaves shared projects and deletes the ones only it was on", async () => {
    const world = await anasRecord();
    const { db, values } = world;

    const departure = await leaveProjectRecords(db, "ana", later(1));
    expect(departure).toMatchObject({
      keysRevoked: 1,
      projectsLeft: 2,
      projectsDeleted: 1,
      // ben's task for koda.
      handoffsDeleted: 1,
      // s1: news reaches people only.
      signalsDeleted: 1,
    });

    expect(await verifyAgentKey(db, world.token, later(1))).toBeNull();
    // Only ana was on it: the project, its contents and its source claim go.
    expect(
      [...values.keys()].filter(
        (path) =>
          path.includes(world.alone) ||
          (path.startsWith("recordSourceKeys/") &&
            values.get(path)?.["projectId"] === world.alone),
      ),
    ).toEqual([]);
    // Someone else owns it: it stays, without ana.
    const coOwned = await loadProject(db, world.coOwned);
    expect(coOwned.members).toEqual({ ben: "owner" });
    expect(coOwned.status).toBe("active");
    // Nobody left owns it: archived and private, never deleted out from under ben.
    const watched = await loadProject(db, world.watched);
    expect(watched).toMatchObject({
      members: { ben: "viewer" },
      status: "archived",
      visibility: "private",
    });
    // Ana's handoffs and news are gone; ben's stay.
    const inbox = [...values.entries()].filter(([p]) =>
      p.startsWith("recordInbox/"),
    );
    expect(inbox.map(([, d]) => d["holderId"])).toEqual(["ben"]);
    expect(values.has("recordSignals/s1")).toBe(false);
    expect(values.has("recordSignals/s2")).toBe(true);
  });

  it("leaves nothing an old session or key could still reach", async () => {
    const world = await anasRecord();
    await leaveProjectRecords(world.db, "ana", later(1));
    const coOwned = await loadProject(world.db, world.coOwned);
    expect(() => authorize(ana, coOwned, "read")).toThrow(RecordRuleBroken);
    expect(await readInbox(world.db, ana)).toEqual([]);
  });

  it("can run again after a partial failure without undoing anyone else", async () => {
    const world = await anasRecord();
    await leaveProjectRecords(world.db, "ana", later(1));
    const again = await leaveProjectRecords(world.db, "ana", later(2));
    expect(again).toEqual({
      keysRevoked: 0,
      projectsLeft: 0,
      projectsDeleted: 0,
      handoffsDeleted: 0,
      signalsDeleted: 0,
    });
    expect((await loadProject(world.db, world.coOwned)).members).toEqual({
      ben: "owner",
    });
  });
});
