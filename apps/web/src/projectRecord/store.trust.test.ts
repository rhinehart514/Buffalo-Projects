import type { DocumentData, Firestore } from "firebase-admin/firestore";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { authorize, RecordRuleBroken, type ActorGrant } from "./core";
import {
  attachSource,
  changeProjectMembers,
  createProject,
  createRun,
  leaveProjectRecords,
  listRuns,
  loadProject,
  mintAgentKey,
  personGrant,
  readCrew,
  readInbox,
  recordEvents,
  revokeAgentKey,
  setAgentSkills,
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

function storedRuns(values: Map<string, DocumentData>) {
  return [...values.entries()]
    .filter(([path]) => path.startsWith("recordRuns/"))
    .map(([, data]) => data);
}

beforeEach(() => {
  vi.stubEnv("PROJECT_RECORD_BUILDER_IDS", "ana,ben");
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("scheduled runs stay inside the key that set them", () => {
  it("reaches only the key's projects, now and on every repeat, and keeps the question", async () => {
    const { db, values } = recordFixture();
    const mine = await project(db, "Mine");
    const other = await project(db, "Other");
    const koda = await key(db, {
      scopes: ["read", "record", "loops"],
      projectIds: [mine],
    });

    const run = await createRun(
      db,
      koda,
      {
        skill: "uptime",
        runner: { holderId: "ana", label: "koda" },
        target: { all: true },
        every: "day",
        ask: "Is the site up?",
      },
      T0,
    );
    expect(Object.keys(run.items)).toEqual([mine]);
    expect(run.memberIds).toEqual([]);

    await readInbox(db, ana, later(2));
    const repeat = storedRuns(values).find((r) => r["scheduleId"] === run.id);
    const repeated = Object.keys(
      z.record(z.string(), z.unknown()).parse(repeat?.["items"]),
    );
    expect(repeated).toEqual([mine]);
    expect(repeated).not.toContain(other);
    expect(repeat?.["ask"]).toBe("Is the site up?");
  });

  it("stops when the key is revoked or its person loses the record", async () => {
    const { db, values } = recordFixture();
    const mine = await project(db, "Mine", { ben: "owner" });
    const koda = await key(db, {
      scopes: ["read", "record"],
      projectIds: null,
    });
    const input = {
      skill: "uptime",
      runner: { holderId: "ana", label: "koda" },
      target: { all: true as const },
      every: "day" as const,
    };
    const byKey = await createRun(db, koda, { ...input, clientId: "k" }, T0);
    const byAna = await createRun(db, ana, { ...input, clientId: "p" }, T0);

    await revokeAgentKey(
      db,
      "ana",
      koda.actor.kind === "agent" ? koda.actor.keyId : "",
      T0,
    );
    vi.stubEnv("PROJECT_RECORD_BUILDER_IDS", "ben");
    await readInbox(db, ben, later(2));

    expect(values.get(`recordRuns/${byKey.id}`)).toMatchObject({
      every: null,
      nextAt: null,
    });
    expect(values.get(`recordRuns/${byAna.id}`)).toMatchObject({
      every: null,
      nextAt: null,
    });
    expect(storedRuns(values).filter((r) => r["scheduleId"])).toEqual([]);
    expect(mine).toBeTruthy();
  });

  it("turns away a key that can't record", async () => {
    const { db } = recordFixture();
    await project(db, "Mine");
    const reader = await key(db, { scopes: ["read"], projectIds: null });
    await expect(
      createRun(
        db,
        reader,
        {
          skill: "uptime",
          runner: { holderId: "ana", label: "koda" },
          target: { all: true },
          every: "day",
        },
        T0,
      ),
    ).rejects.toMatchObject({ code: "forbidden" });
  });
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
    expect(await readInbox(db, ben, later(1))).toHaveLength(1);

    await recordEvents(
      db,
      ben,
      id,
      [{ clientId: "n1", kind: "note", title: "Shipped", resolves: loopId }],
      later(1),
    );
    expect(await readInbox(db, ben, later(1))).toEqual([]);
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
      run: null,
      state: "open",
      assignedAt: T0.toISOString(),
    });
    expect((await readInbox(db, ben, T0)).map((i) => i.projectId)).toEqual([
      id,
    ]);

    await changeProjectMembers(db, ana, id, { remove: ["ben"] }, later(1));
    expect(await readInbox(db, ben, later(1))).toEqual([]);
    expect(
      [...values.keys()].filter((path) =>
        path.startsWith(`recordInbox/${id}_`),
      ),
    ).toEqual([]);
  });
});

describe("runs and crew show only what the reader can read", () => {
  it("lists only a reader's own projects and never who else can see a run", async () => {
    const { db } = recordFixture();
    const solo = await project(db, "Solo");
    const shared = await project(db, "Shared", { ben: "owner" });
    await createRun(
      db,
      ana,
      {
        skill: "uptime",
        runner: { holderId: "ana", label: "koda" },
        target: { projectIds: [solo, shared] },
        every: null,
      },
      T0,
    );

    const [view] = await listRuns(db, ben, T0);
    expect(view!.items.map((i) => i.projectId)).toEqual([shared]);
    expect(Object.keys(view!.run.items)).toEqual([shared]);
    expect(view!.run.target).toEqual({ projectIds: [shared] });
    expect(view!.run.memberIds).toEqual([]);

    const narrow = await key(db, { scopes: ["read"], projectIds: [solo] });
    const [keyView] = await listRuns(db, narrow, T0);
    expect(keyView!.items.map((i) => i.projectId)).toEqual([solo]);
  });

  it("counts people and queued work on a key's projects alone", async () => {
    const { db } = recordFixture();
    const one = await project(db, "One", { ben: "owner" });
    const two = await project(db, "Two", { cleo: "owner" });
    const koda = await key(db, {
      scopes: ["read", "record"],
      projectIds: [one],
    });
    for (const id of [one, two]) {
      await recordEvents(
        db,
        ana,
        id,
        [
          {
            clientId: `t-${id}`,
            kind: "task",
            title: "Check it",
            data: { assignee: { holderId: "ana", label: "koda" } },
          },
        ],
        T0,
      );
    }
    const crew = await readCrew(db, koda);
    expect(crew.people).toEqual(["ana", "ben"]);
    expect(crew.agents).toMatchObject([{ label: "koda", queued: 1 }]);
    expect((await readCrew(db, ana)).agents).toMatchObject([
      { label: "koda", queued: 2 },
    ]);
  });
});

describe("the old account key", () => {
  it("is told it has no skills to report instead of failing", async () => {
    const { db } = recordFixture();
    const legacy: ActorGrant = {
      actor: {
        kind: "agent",
        keyId: "legacyana",
        holderId: "ana",
        label: "Account key",
      },
      principalId: "ana",
      scopes: ["read", "record", "loops", "sources"],
      projectIds: null,
    };
    await expect(setAgentSkills(db, legacy, [], T0)).rejects.toMatchObject({
      code: "forbidden",
    });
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
    const schedule = await createRun(
      db,
      ana,
      {
        skill: "uptime",
        runner: { holderId: "ana", label: "koda" },
        target: { all: true },
        every: "day",
      },
      T0,
    );
    seed("recordSignals/s1", { recipient: "p:ana", projectId: coOwned });
    seed("recordSignals/s2", { recipient: "p:ben", projectId: coOwned });
    return { ...fixture, alone, coOwned, watched, token, schedule };
  }

  it("revokes its keys, leaves shared projects and deletes the ones only it was on", async () => {
    const world = await anasRecord();
    const { db, values } = world;

    const departure = await leaveProjectRecords(db, "ana", later(1));
    expect(departure).toMatchObject({
      keysRevoked: 1,
      projectsLeft: 2,
      projectsDeleted: 1,
      schedulesStopped: 1,
      // ben's task for koda, and the schedule's task on each of ana's three projects.
      handoffsDeleted: 4,
      // The news of each of those handoffs, and s1.
      signalsDeleted: 5,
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
    const run = values.get(`recordRuns/${world.schedule.id}`);
    expect(run).toMatchObject({ every: null, nextAt: null });
    expect(run?.["memberIds"]).not.toContain("ana");
  });

  it("leaves nothing an old session or key could still reach", async () => {
    const world = await anasRecord();
    await leaveProjectRecords(world.db, "ana", later(1));
    const coOwned = await loadProject(world.db, world.coOwned);
    expect(() => authorize(ana, coOwned, "read")).toThrow(RecordRuleBroken);
    expect(await readInbox(world.db, ana, later(1))).toEqual([]);
    expect(await listRuns(world.db, ana, later(1))).toEqual([]);
  });

  it("can run again after a partial failure without undoing anyone else", async () => {
    const world = await anasRecord();
    await leaveProjectRecords(world.db, "ana", later(1));
    const again = await leaveProjectRecords(world.db, "ana", later(2));
    expect(again).toEqual({
      keysRevoked: 0,
      projectsLeft: 0,
      projectsDeleted: 0,
      schedulesStopped: 0,
      handoffsDeleted: 0,
      signalsDeleted: 0,
    });
    expect((await loadProject(world.db, world.coOwned)).members).toEqual({
      ben: "owner",
    });
  });
});
