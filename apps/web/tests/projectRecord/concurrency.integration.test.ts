import type { Actor, EventInput } from "@buffalo/schema";
import { initializeApp } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { RecordRuleBroken, type ActorGrant } from "@/projectRecord/core";
import {
  actOnLoop,
  attachSource,
  changeProjectMembers,
  createProject,
  mintAgentKey,
  personGrant,
  readBrief,
  readPortfolio,
  recordEvents,
  RECORD_COLLECTIONS,
  revokeAgentKey,
  updateProject,
  verifyAgentKey,
} from "@/projectRecord/store";

/**
 * Runs against a real, isolated Firestore emulator. These are the promises
 * the record makes to 100 concurrent agents: no lost writes, no duplicates on
 * retry, one winner per claim, one owner per source.
 */

let db: Firestore;
const now = () => new Date();
const ana = personGrant("ana");
const ben = personGrant("ben");
const cleo = personGrant("cleo");

function agent(n: number, holder = "ana"): ActorGrant {
  const actor: Actor = {
    kind: "agent",
    keyId: `agent${String(n).padStart(3, "0")}`,
    holderId: holder,
    label: `agent ${n}`,
  };
  return {
    actor,
    principalId: holder,
    scopes: ["read", "record", "loops", "sources"],
    projectIds: null,
  };
}

async function shared(name: string, level?: "work" | "act") {
  const project = await createProject(
    db,
    ana,
    { name, line: "", status: "active" },
    now(),
  );
  const joined = await changeProjectMembers(
    db,
    ana,
    project.id,
    { add: { ben: "owner", cleo: "owner" } },
    now(),
  );
  if (level) {
    // Taking someone else's work is Work; owners raise agents to it.
    await updateProject(
      db,
      ana,
      project.id,
      { expectedRevision: joined.revision, agents: { level, people: {} } },
      now(),
    );
  }
  return project;
}

async function settle<T>(work: Promise<T>[]) {
  const results = await Promise.allSettled(work);
  return {
    ok: results
      .filter((r): r is PromiseFulfilledResult<T> => r.status === "fulfilled")
      .map((r) => r.value),
    failed: results.flatMap((r) =>
      r.status === "rejected"
        ? [r.reason instanceof Error ? r.reason : new Error(String(r.reason))]
        : [],
    ),
  };
}

/** What a caller sees: a broken rule's code, or "busy" when Firestore gave up on contention. */
function outcomeOf(error: Error): string {
  if (error instanceof RecordRuleBroken) {
    return error.code;
  }
  return "code" in error && error.code === 10 ? "busy" : error.message;
}

beforeAll(() => {
  db = getFirestore(
    initializeApp({ projectId: "demo-buffalo-record" }, "record-integration"),
  );
});

afterAll(async () => {
  await db.terminate();
});

describe("concurrent writes", () => {
  it("keeps every event from 100 agents writing to one project at once, and absorbs every retry", async () => {
    const project = await shared("Hundred agents");
    const batch = (n: number): EventInput[] =>
      Array.from({ length: 10 }, (_, i) => ({
        clientId: `run-${i}`,
        kind: "note" as const,
        title: `Agent ${n} step ${i}`,
      }));
    const started = Date.now();
    const first = await settle(
      Array.from({ length: 100 }, (_, n) =>
        recordEvents(db, agent(n), project.id, batch(n), now()),
      ),
    );
    const writeMs = Date.now() - started;
    // Everything an agent's first attempt did not land, it retries; then everyone retries once more.
    const retried = await settle(
      Array.from({ length: 100 }, (_, n) =>
        recordEvents(db, agent(n), project.id, batch(n), now()),
      ),
    );
    const again = await settle(
      Array.from({ length: 100 }, (_, n) =>
        recordEvents(db, agent(n), project.id, batch(n), now()),
      ),
    );
    expect(retried.failed).toEqual([]);
    expect(again.failed).toEqual([]);
    expect(again.ok.flat().every((r) => r.outcome === "duplicate")).toBe(true);
    const stored = await db
      .collection(RECORD_COLLECTIONS.projects)
      .doc(project.id)
      .collection(RECORD_COLLECTIONS.events)
      .where("kind", "==", "note")
      .count()
      .get();
    expect(stored.data().count).toBe(1000);
    console.info(
      `[record] 100 agents x 10 events: ${first.failed.length} first-attempt failures, ${writeMs} ms`,
    );
  });

  it("treats a reused clientId with different content as a conflict, not an overwrite", async () => {
    const project = await shared("Conflicts");
    await recordEvents(
      db,
      agent(1),
      project.id,
      [{ clientId: "same", kind: "note", title: "First" }],
      now(),
    );
    await expect(
      recordEvents(
        db,
        agent(1),
        project.id,
        [{ clientId: "same", kind: "note", title: "Second" }],
        now(),
      ),
    ).rejects.toMatchObject({ code: "conflict" });
    // Another agent's identical clientId is its own event.
    const other = await recordEvents(
      db,
      agent(2),
      project.id,
      [{ clientId: "same", kind: "note", title: "Second" }],
      now(),
    );
    expect(other[0]?.outcome).toBe("recorded");
  });

  it("gives a loop to exactly one of 50 agents racing to claim it", async () => {
    const project = await shared("Claims", "work");
    const [opened] = await recordEvents(
      db,
      agent(1),
      project.id,
      [{ clientId: "f", kind: "finding", title: "Checkout returns 500" }],
      now(),
    );
    const loopId = opened!.loopId!;
    const race = await settle(
      Array.from({ length: 50 }, (_, n) =>
        actOnLoop(
          db,
          agent(100 + n),
          project.id,
          loopId,
          { action: "claim", minutes: 30 },
          now(),
        ),
      ),
    );
    expect(race.ok).toHaveLength(1);
    // As with sources: under contention Firestore may give up on a transaction
    // (409 "busy", retried by the caller); never a second holder.
    for (const failure of race.failed) {
      expect(["taken", "busy"]).toContain(outcomeOf(failure));
    }
    await expect(
      actOnLoop(
        db,
        agent(999),
        project.id,
        loopId,
        { action: "claim", minutes: 30 },
        now(),
      ),
    ).rejects.toMatchObject({ code: "taken" });
    const winner = race.ok[0]!.claim!.actor;
    const winnerGrant = agent(
      Number(winner.kind === "agent" ? winner.keyId.slice(5) : -1),
    );
    const closed = await actOnLoop(
      db,
      winnerGrant,
      project.id,
      loopId,
      { action: "close", outcome: "done", evidence: [] },
      now(),
    );
    expect(closed.state).toBe("closed");
    await expect(
      actOnLoop(
        db,
        agent(1),
        project.id,
        loopId,
        { action: "claim", minutes: 30 },
        now(),
      ),
    ).rejects.toMatchObject({ code: "conflict" });
  });

  it("lets only one of two founders close the same decision, and a retry of the winner stays a duplicate", async () => {
    const project = await shared("Decisions");
    const [proposal] = await recordEvents(
      db,
      agent(1),
      project.id,
      [{ clientId: "p", kind: "decision", title: "Raise the price" }],
      now(),
    );
    const resolve = (grant: ActorGrant) =>
      recordEvents(
        db,
        grant,
        project.id,
        [
          {
            clientId: "yes",
            kind: "decision",
            title: "Yes, raise it",
            resolves: proposal!.loopId!,
          },
        ],
        now(),
      );
    const race = await settle([resolve(ben), resolve(cleo)]);
    expect(race.ok).toHaveLength(1);
    const loop = (
      await db
        .collection(RECORD_COLLECTIONS.projects)
        .doc(project.id)
        .collection(RECORD_COLLECTIONS.loops)
        .doc(proposal!.loopId!)
        .get()
    ).data()!;
    expect(loop["state"]).toBe("closed");
    const winner = loop["closedBy"].id === "ben" ? ben : cleo;
    const retry = await resolve(winner);
    expect(retry[0]?.outcome).toBe("duplicate");
    await expect(
      recordEvents(
        db,
        agent(2),
        project.id,
        [
          {
            clientId: "agent-yes",
            kind: "decision",
            title: "Agreed",
            resolves: proposal!.loopId!,
          },
        ],
        now(),
      ),
    ).rejects.toBeInstanceOf(RecordRuleBroken);
  });

  it("lets one repo belong to one project no matter how many founders attach it at once", async () => {
    const a = await shared("Attach A");
    const b = await shared("Attach B");
    const spellings = [
      "rhinehart514/RaceRepo",
      "https://github.com/rhinehart514/racerepo",
      "git@github.com:rhinehart514/RaceRepo.git",
    ];
    const race = await settle(
      Array.from({ length: 30 }, (_, n) =>
        attachSource(
          db,
          [ana, ben, cleo][n % 3]!,
          n % 2 ? a.id : b.id,
          { kind: "repo", ref: spellings[n % 3]!, countsPublicly: false },
          now(),
        ),
      ),
    );
    const homes = new Set(race.ok.map((s) => s.projectId));
    expect(homes.size).toBe(1);
    // Under this much contention Firestore may give up on a transaction; the
    // route answers 409 "busy" and the caller retries. A retry then sees the
    // source is taken (or already theirs), never a second home.
    for (const failure of race.failed) {
      expect(["taken", "busy"]).toContain(outcomeOf(failure));
    }
    const [home] = [...homes];
    const retry = await attachSource(
      db,
      ana,
      home === a.id ? b.id : a.id,
      { kind: "repo", ref: spellings[0]!, countsPublicly: false },
      now(),
    ).catch((error: Error) => outcomeOf(error));
    expect(retry).toBe("taken");
    const keys = await db
      .collection(RECORD_COLLECTIONS.sourceKeys)
      .where("key", "==", "repo:github.com/rhinehart514/racerepo")
      .count()
      .get();
    expect(keys.data().count).toBe(1);
  });

  it("keeps the newest reading per name when sensors report out of order", async () => {
    const project = await shared("Device");
    const source = await attachSource(
      db,
      ana,
      project.id,
      { kind: "device", ref: "dispenser-01", countsPublicly: false },
      now(),
    );
    const device: ActorGrant = {
      actor: { kind: "source", sourceId: source.id, adapter: "device" },
      principalId: "ana",
      scopes: ["record"],
      projectIds: null,
    };
    const base = Date.now() - 60 * 60_000;
    const order = Array.from({ length: 40 }, (_, i) => i).sort(
      () => Math.random() - 0.5,
    );
    await settle(
      order.map((i) =>
        recordEvents(
          db,
          device,
          project.id,
          [
            {
              clientId: `r${i}`,
              kind: "reading",
              title: "Doses left",
              sourceId: source.id,
              at: new Date(base + i * 60_000).toISOString(),
              data: { name: "doses", value: i, unit: "" },
            },
          ],
          now(),
        ),
      ),
    );
    const latest = await db
      .collection(RECORD_COLLECTIONS.projects)
      .doc(project.id)
      .collection(RECORD_COLLECTIONS.latest)
      .get();
    expect(latest.docs).toHaveLength(1);
    expect(latest.docs[0]!.get("data.value")).toBe(39);
    const brief = await readBrief(db, ana, project.id, now());
    expect(brief.state.stage).toBe("live");
  });
});

describe("identity and access", () => {
  it("revokes one agent key without touching another", async () => {
    const one = await mintAgentKey(
      db,
      "ana",
      { label: "koda", scopes: ["read", "record"], projectIds: null },
      now(),
    );
    const two = await mintAgentKey(
      db,
      "ana",
      { label: "swarm", scopes: ["read"], projectIds: null },
      now(),
    );
    await revokeAgentKey(db, "ana", one.key.id, now());
    expect(await verifyAgentKey(db, one.token, now())).toBeNull();
    expect(await verifyAgentKey(db, two.token, now())).toMatchObject({
      actor: { label: "swarm" },
      scopes: ["read"],
    });
    expect(await verifyAgentKey(db, `${two.token}x`, now())).toBeNull();
    await expect(
      revokeAgentKey(db, "ben", two.key.id, now()),
    ).rejects.toMatchObject({ code: "not-found" });
  });

  it("ends a key's reach the moment its holder leaves the project", async () => {
    const project = await shared("Leaving");
    const minted = await mintAgentKey(
      db,
      "ben",
      { label: "critic", scopes: ["read", "record"], projectIds: null },
      now(),
    );
    const grant = (await verifyAgentKey(db, minted.token, now()))!;
    await recordEvents(
      db,
      grant,
      project.id,
      [{ clientId: "1", kind: "note", title: "Review done" }],
      now(),
    );
    await changeProjectMembers(db, ana, project.id, { remove: ["ben"] }, now());
    await expect(
      recordEvents(
        db,
        grant,
        project.id,
        [{ clientId: "2", kind: "note", title: "Another" }],
        now(),
      ),
    ).rejects.toMatchObject({ code: "not-found" });
  });

  it("shows each founder the same 100-project portfolio, with attention sorted first", async () => {
    const isolated = getFirestore(
      initializeApp({ projectId: "demo-buffalo-record" }, "portfolio"),
    );
    const owners = ["p-ana", "p-ben", "p-cleo"].map(personGrant);
    const projects = [];
    for (let i = 0; i < 100; i += 1) {
      const project = await createProject(
        isolated,
        owners[0]!,
        {
          name: `Venture ${String(i).padStart(3, "0")}`,
          line: "",
          status: i % 10 === 0 ? "paused" : "active",
        },
        now(),
      );
      await changeProjectMembers(
        isolated,
        owners[0]!,
        project.id,
        { add: { "p-ben": "owner", "p-cleo": "owner" } },
        now(),
      );
      projects.push(project);
    }
    await recordEvents(
      isolated,
      owners[1]!,
      projects[5]!.id,
      [{ clientId: "q", kind: "question", title: "Ship hardware v2?" }],
      now(),
    );
    const started = Date.now();
    const rows = await readPortfolio(isolated, owners[2]!, now());
    const coldMs = Date.now() - started;
    const warmStarted = Date.now();
    await readPortfolio(isolated, owners[1]!, now());
    const warmMs = Date.now() - warmStarted;
    expect(rows).toHaveLength(100);
    expect(rows[0]!.project.id).toBe(projects[5]!.id);
    expect(rows.at(-1)!.project.status).toBe("paused");
    console.info(
      `[record] portfolio of 100: cold ${coldMs} ms, warm ${warmMs} ms`,
    );
    await isolated.terminate();
  });
});
