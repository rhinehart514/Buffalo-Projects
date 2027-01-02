import type { Firestore } from "firebase-admin/firestore";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { EVENT_KIND_RULES } from "@buffalo/schema";

import { authorize, RecordRuleBroken, type ActorGrant } from "./core";
import {
  attachSource,
  changeBrief,
  changeProjectMembers,
  createProject,
  leaveProjectRecords,
  loadProject,
  mintAgentKey,
  personGrant,
  readBrief,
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

/** Work handed to someone before 12/12, as it is still stored. */
function seedHanded(
  seed: ReturnType<typeof recordFixture>["seed"],
  projectId: string,
  loopId: string,
  to: { holderId: string; label: string | null },
) {
  seed(`recordInbox/${projectId}_${loopId}`, {
    ...to,
    projectId,
    projectName: "Stored",
    loopId,
    kind: "task",
    title: "Handed before 12/12",
    severity: null,
    state: "open",
    assignedAt: T0.toISOString(),
  });
}

describe("writes after 12/12", () => {
  it("refuse every retired kind with its fix, and write nothing", async () => {
    const { db, values } = recordFixture();
    const id = await project(db, "Shop", { ben: "owner" });
    const before = values.size;
    for (const kind of [
      "task",
      "question",
      "finding",
      "request",
      "next",
    ] as const) {
      await expect(
        recordEvents(db, ana, id, [{ clientId: kind, kind, title: "x" }], T0),
      ).rejects.toMatchObject({
        code: "invalid",
        message: EVENT_KIND_RULES[kind].retired,
      });
    }
    expect(values.size).toBe(before);
    expect(
      [...values.keys()].filter(
        (path) =>
          path.includes("/recordLoops/") || path.startsWith("recordInbox/"),
      ),
    ).toEqual([]);
  });

  it("let a key minted with the loops scope still read and record, and nothing more", async () => {
    const { db } = recordFixture();
    const id = await project(db, "Shop");
    const old = await key(db, {
      scopes: ["read", "record", "loops"],
      projectIds: null,
    });
    await expect(readBrief(db, old, id, later(1))).resolves.toMatchObject({
      project: { id, name: "Shop" },
    });
    const [noted] = await recordEvents(
      db,
      old,
      id,
      [{ clientId: "n1", kind: "note", title: "Shipped the form" }],
      later(1),
    );
    expect(noted).toEqual({
      id: noted!.id,
      clientId: "n1",
      outcome: "recorded",
    });
    await expect(
      attachSource(
        db,
        old,
        id,
        { kind: "site", ref: "example.com", countsPublicly: false },
        later(1),
      ),
    ).rejects.toMatchObject({ code: "forbidden" });
  });

  it("write the brief only from a person, keeping what is stored", async () => {
    const { db, values } = recordFixture();
    const id = await project(db, "Shop");
    const path = `projectRecords/${id}`;
    const stored = values.get(path)!;
    values.set(path, {
      ...stored,
      brief: {
        version: 2,
        boundaries: { money: "ask" },
        lines: [
          {
            id: "p1",
            section: "who",
            text: "An agent's guess",
            by: { kind: "agent", keyId: "k", holderId: "ana", label: "koda" },
            at: T0.toISOString(),
            state: "proposed",
            reason: "",
          },
        ],
      },
    });
    const written = await changeBrief(
      db,
      ana,
      id,
      { op: "write", section: "who", text: "Carers", expectedVersion: 2 },
      later(1),
    );
    // Readers see the owners' notes only.
    expect(written.brief.boundaries).toEqual({});
    expect(written.brief.lines.map((line) => line.text)).toEqual(["Carers"]);
    const read = await readBrief(db, ana, id, later(1));
    expect(read.project.brief).toEqual(written.brief);
    expect(read).not.toHaveProperty("openLoops");
    expect(read).not.toHaveProperty("briefReads");
    // Storage keeps what the release before 12/12 reads, version moved on.
    expect(values.get(path)?.["brief"]).toMatchObject({
      version: 3,
      boundaries: { money: "ask" },
      lines: [{ id: "p1", state: "proposed" }, { text: "Carers" }],
    });
    const koda = await key(db, {
      scopes: ["read", "record"],
      projectIds: null,
    });
    await expect(
      changeBrief(
        db,
        koda,
        id,
        { op: "write", section: "who", text: "Mine", expectedVersion: 3 },
        later(1),
      ),
    ).rejects.toMatchObject({ code: "forbidden" });
  });
});

describe("work handed before 12/12 follows who is on the project", () => {
  it("drops what was handed to someone once they leave", async () => {
    const { db, values, seed } = recordFixture();
    const id = await project(db, "Shop", { ben: "owner" });
    seedHanded(seed, id, "t1", { holderId: "ben", label: null });
    seedHanded(seed, id, "t2", { holderId: "ana", label: null });

    await changeProjectMembers(db, ana, id, { remove: ["ben"] }, later(1));
    expect(
      [...values.keys()].filter((path) =>
        path.startsWith(`recordInbox/${id}_`),
      ),
    ).toEqual([`recordInbox/${id}_t2`]);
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
    seedHanded(seed, coOwned, "t1", { holderId: "ana", label: "koda" });
    seedHanded(seed, coOwned, "t2", { holderId: "ben", label: null });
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
    expect(
      [...world.values.entries()].filter(
        ([path, doc]) =>
          path.startsWith("recordInbox/") && doc["holderId"] === "ana",
      ),
    ).toEqual([]);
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
