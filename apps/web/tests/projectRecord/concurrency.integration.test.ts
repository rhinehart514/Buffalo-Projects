import type { Actor, EventInput } from "@buffalo/schema";
import { initializeApp } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { RecordRuleBroken, type ActorGrant } from "@/projectRecord/core";
import { readYourList } from "@/projectRecord/publicRead";
import { readProjectReadings } from "@/projectRecord/readings";
import { readingsRef } from "@/projectRecord/evidenceStore";
import { writeSourceFacts } from "@/projectRecord/sourceReadStore";
import {
  attachSource,
  changeProjectMembers,
  createProject,
  deleteProject,
  loadProject,
  mintAgentKey,
  personGrant,
  projectRef,
  readBrief,
  readPortfolio,
  recordEvents,
  RECORD_COLLECTIONS,
  revokeAgentKey,
  sourceAdapterGrant,
  updateProject,
  verifyAgentKey,
} from "@/projectRecord/store";

/**
 * Runs against a real, isolated Firestore emulator. These are the promises
 * the record makes to 100 concurrent agents: no lost writes, no duplicates on
 * retry, one owner per source.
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
    scopes: ["read", "record", "sources"],
    projectIds: null,
  };
}

async function shared(name: string) {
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

  it("lets one repo belong to one project no matter how many founders attach it at once", async () => {
    const a = await shared("Attach A");
    const b = await shared("Attach B");
    // All three signed in with the GitHub account it sits under, so each
    // attach would hold the address and the race is for it.
    await Promise.all(
      ["ana", "ben", "cleo"].map((uid) =>
        db.collection("users").doc(uid).set({ githubLogin: "rhinehart514" }),
      ),
    );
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
      agent(1, "p-ben"),
      projects[5]!.id,
      [
        {
          clientId: "smoke",
          kind: "check",
          title: "Smoke: checkout fails",
          data: { name: "smoke", result: "fail" },
        },
      ],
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

  it("keeps nobody waiting when eight look at once, on eight servers, and a write lands", async () => {
    const servers = Array.from({ length: 8 }, (_, i) =>
      getFirestore(
        initializeApp({ projectId: "demo-buffalo-record" }, `looks-${i}`),
      ),
    );
    const look = (server: Firestore, projectId: string) =>
      readProjectReadings(server, ana, projectId, now(), {
        privateSources: true,
      });
    const warm = await shared("Warm up");
    await Promise.all(servers.map((server) => look(server, warm.id)));
    for (const marked of [true, false]) {
      const project = await shared("Everyone at once");
      if (!marked) {
        // Nothing recorded since marks began.
        await readingsRef(db, project.id).delete();
      }
      const started = Date.now();
      await Promise.all(servers.map((server) => look(server, project.id)));
      // A lock two of them held would be waited on for two seconds.
      expect(Date.now() - started).toBeLessThan(1_500);
      expect((await readingsRef(db, project.id).get()).get("own")).toBeTruthy();
    }
    const project = await shared("Written while looked at");
    const looks = Promise.all(
      servers.map((server) => look(server, project.id)),
    );
    const started = Date.now();
    await recordEvents(
      db,
      agent(1),
      project.id,
      [{ clientId: "n", kind: "note", title: "x" }],
      now(),
    );
    expect(Date.now() - started).toBeLessThan(1_500);
    await looks;
    for (const marked of [true, false]) {
      const leaving = await shared("Deleted while looked at");
      if (!marked) {
        await readingsRef(db, leaving.id).delete();
      }
      // Some are told it is gone; none may leave its readings behind.
      const looking = Promise.allSettled(
        servers.map((server) => look(server, leaving.id)),
      );
      await deleteProject(db, ana, leaving.id);
      await looking;
      expect((await readingsRef(db, leaving.id).get()).exists).toBe(false);
    }
    await Promise.all(servers.map((server) => server.terminate()));
  });

  it("never keeps readings older than the last write while two servers read and write at once", async () => {
    const other = getFirestore(
      initializeApp({ projectId: "demo-buffalo-record" }, "readings-other"),
    );
    const project = await shared("Read while written");
    const repo = await attachSource(
      db,
      ana,
      project.id,
      { kind: "deploy", ref: "read-while-written", countsPublicly: true },
      now(),
    );
    const reader = sourceAdapterGrant("ana", project.id, repo.id, "github");
    const read = (server: Firestore) =>
      readProjectReadings(server, ana, project.id, now(), {
        privateSources: true,
      });
    const recorded = (r: Awaited<ReturnType<typeof read>>) =>
      r.sourceDays[repo.id]?.reduce((a, b) => a + b, 0);
    let written = 0;
    for (let round = 0; round < 25; round += 1) {
      const server = round % 2 ? other : db;
      const { failed } = await settle([
        recordEvents(
          server,
          reader,
          project.id,
          [
            {
              clientId: `w${round}`,
              kind: "commit",
              title: "x",
              sourceId: repo.id,
            },
          ],
          now(),
        ),
        read(db),
        read(other),
        read(server),
      ]);
      expect(failed).toEqual([]);
      written += 1;
      expect(recorded(await read(other))).toBe(written);
      // Kept by now, and still every write.
      expect(recorded(await read(db))).toBe(written);
      expect((await readingsRef(db, project.id).get()).get("own")).toBeTruthy();
    }
    await other.terminate();
  });

  it("never lists a state older than the last write while two servers read and write at once", async () => {
    const other = getFirestore(
      initializeApp({ projectId: "demo-buffalo-record" }, "states-other"),
    );
    const project = await createProject(
      db,
      personGrant("dee"),
      { name: "Listed while written", line: "", status: "active" },
      now(),
    );
    const dee = personGrant("dee");
    const listed = async (server: Firestore) =>
      (await readPortfolio(server, dee, now()))[0]!.state.activity.reduce(
        (a, b) => a + b,
        0,
      );
    for (let round = 1; round <= 25; round += 1) {
      const server = round % 2 ? other : db;
      const { failed } = await settle<unknown>([
        recordEvents(
          server,
          dee,
          project.id,
          [{ clientId: `w${round}`, kind: "note", title: "x" }],
          now(),
        ),
        listed(db),
        listed(other),
        readBrief(server, dee, project.id, now()),
      ]);
      expect(failed).toEqual([]);
      expect(await listed(other)).toBe(round);
      // Kept by now, and still every write.
      expect(await listed(db)).toBe(round);
    }
    await other.terminate();
  });

  it("never lists a card older than the last write while two servers read and write at once", async () => {
    const other = getFirestore(
      initializeApp({ projectId: "demo-buffalo-record" }, "cards-other"),
    );
    const fay = personGrant("fay");
    await db.doc("builders/fay").set({
      name: "Fay",
      handle: "fay",
      email: "fay@example.test",
    });
    await db.doc("handleIndex/fay").set({ uid: "fay" });
    const project = await createProject(
      db,
      fay,
      { name: "Carded while written", line: "", status: "active" },
      now(),
    );
    const source = await attachSource(
      db,
      fay,
      project.id,
      { kind: "site", ref: "https://fay.example.test", countsPublicly: true },
      now(),
    );
    const listed = async (server: Firestore) =>
      (await readYourList(server, "fay", "fay"))![0]!;
    for (let round = 1; round <= 25; round += 1) {
      const server = round % 2 ? other : db;
      const picture = `https://fay.example.test/${round}.png`;
      const { failed } = await settle<unknown>([
        recordEvents(
          server,
          agent(1, "fay"),
          project.id,
          [{ clientId: `w${round}`, kind: "note", title: `Note ${round}` }],
          now(),
        ),
        writeSourceFacts(server, fay, project.id, {
          sourceId: source.id,
          kind: "site",
          readAt: now().toISOString(),
          lines: [],
          picture: { url: picture, source: "https://fay.example.test" },
          values: {},
        }),
        listed(db),
        listed(other),
        readBrief(server, fay, project.id, now()),
      ]);
      expect(failed).toEqual([]);
      // The first works it out and keeps it; the second reads what was kept.
      for (const reader of [other, db]) {
        const { view, here } = await listed(reader);
        expect(here.map(({ did }) => did)).toEqual([`Note ${round}`]);
        expect(view.picture).toBe(picture);
      }
    }
    await other.terminate();
  });

  it("keeps nobody waiting when eight list projects at once, and a write or a change lands", async () => {
    const eve = personGrant("eve");
    const servers = Array.from({ length: 8 }, (_, i) =>
      getFirestore(
        initializeApp({ projectId: "demo-buffalo-record" }, `lists-${i}`),
      ),
    );
    const project = await createProject(
      db,
      eve,
      { name: "Listed by everyone", line: "", status: "active" },
      now(),
    );
    const list = () =>
      Promise.all(servers.map((server) => readPortfolio(server, eve, now())));
    const state = projectRef(db, project.id).collection(
      RECORD_COLLECTIONS.state,
    );
    const quick = async <T>(work: () => Promise<T>) => {
      const started = Date.now();
      await work();
      // A lock two of them held would be waited on for two seconds.
      expect(Date.now() - started).toBeLessThan(1_500);
    };
    await list();
    for (const clear of ["nothing", "current", "trend"]) {
      await state.doc(clear).delete();
      await recordEvents(
        db,
        eve,
        project.id,
        [{ clientId: clear, kind: "note", title: "x" }],
        now(),
      );
      await quick(list);
      expect((await state.doc("current").get()).exists).toBe(true);
    }
    // Everyone folds while one writes and another pauses it.
    await state.doc("current").delete();
    const looking = list();
    await quick(() =>
      recordEvents(
        db,
        eve,
        project.id,
        [{ clientId: "last", kind: "note", title: "x" }],
        now(),
      ),
    );
    await quick(async () => {
      const { revision } = await loadProject(db, project.id);
      await updateProject(
        db,
        eve,
        project.id,
        { expectedRevision: revision, status: "paused" },
        now(),
      );
    });
    await looking;
    for (const [row] of await list()) {
      expect(row!.project.status).toBe("paused");
      expect(row!.state.activity.at(-1)).toBeGreaterThanOrEqual(4);
    }
    // Some may still list it; none may leave its state behind.
    await state.doc("current").delete();
    const last = Promise.allSettled(
      servers.map((server) => readPortfolio(server, eve, now())),
    );
    await deleteProject(db, eve, project.id);
    await last;
    expect((await state.get()).docs.map((doc) => doc.id)).toEqual([]);
    await Promise.all(servers.map((server) => server.terminate()));
  });
});
