// @vitest-environment node
import { recordEventSchema, type EventInput } from "@buffalo/schema";
import type {
  CollectionReference,
  Firestore,
  OrderByDirection,
  Query,
} from "firebase-admin/firestore";
import { describe, expect, it } from "vitest";

import type { ActorGrant } from "./core";
import { readProjectPage, readYourList } from "./publicRead";
import { confirmSource } from "./sourceClaimStore";
import { writeSourceFacts } from "./sourceReadStore";
import {
  attachSource,
  changeProjectMembers,
  createProject,
  deleteProject,
  detachSource,
  loadProject,
  personGrant,
  projectRef,
  readPortfolio,
  RECORD_COLLECTIONS,
  recordEvents,
  sourceAdapterGrant,
  updateProject,
} from "./store";

import { createFirestoreFixture } from "@/test/firestoreFixture";
import { DAY_MS, HOUR_MS, MINUTE_MS } from "@/time/duration";

const START = Date.parse("2026-10-20T15:00:00.000Z");
const at = (time: number) => new Date(time);
const ana = personGrant("ana");
const agentCalled = (label: string, holderId = "ana"): ActorGrant => ({
  actor: { kind: "agent", keyId: `k-${label}`, holderId, label },
  principalId: holderId,
  scopes: ["read", "record", "sources"],
  projectIds: null,
});
const claude = agentCalled("Claude");
const REPO = "https://github.com/ana/koda";
const WAITING = "https://github.com/someone/else";
const CHANNEL = "https://www.npmjs.com/package/koda";

/** Ana owns two projects; bo is a contributor and cy a viewer on the first. */
async function started() {
  const fixture = createFirestoreFixture();
  const { db } = fixture;
  await db.collection("users").doc("ana").set({ githubLogin: "ana" });
  for (const uid of ["ana", "bo", "cy", "dee"]) {
    await db
      .collection("builders")
      .doc(uid)
      .set({ name: uid, handle: uid, email: `${uid}@example.test` });
    await db.collection("handleIndex").doc(uid).set({ uid });
  }
  const create = (name: string, owner = ana) =>
    createProject(db, owner, { name, line: "", status: "active" }, at(START));
  const koda = (await create("Koda")).id;
  const other = (await create("Other")).id;
  await changeProjectMembers(
    db,
    ana,
    koda,
    { add: { bo: "contributor", cy: "viewer" } },
    at(START),
  );
  const list = (uid: string, time: number, on: Firestore = db) =>
    readYourList(on, uid, uid, at(time));
  return { ...fixture, koda, other, list, create };
}

const FIELDS = [
  "id",
  "name",
  "description",
  "stage",
  "picture",
  "visibility",
  "status",
  "lastSourcedAt",
  "path",
  "sources",
] as const;

/** What the project's own page and events say, read whole: the list has to agree. */
async function fresh(db: Firestore, id: string, uid: string, time: number) {
  const page = await readProjectPage(db, "ana", id, uid, at(time));
  if (!page) {
    return null;
  }
  const newest = await projectRef(db, id)
    .collection(RECORD_COLLECTIONS.events)
    .orderBy("recordedAt", "desc")
    .limit(40)
    .get();
  const here = new Map<string, { keyId: string; did: string; at: string }>();
  for (const doc of newest.docs) {
    const { actor, title, recordedAt } = recordEventSchema.parse(doc.data());
    if (actor.kind === "agent" && !here.has(actor.keyId)) {
      const { keyId } = actor;
      here.set(keyId, { keyId, did: title, at: recordedAt });
    }
  }
  return {
    view: Object.fromEntries(FIELDS.map((key) => [key, page.project[key]])),
    role: page.role,
    here: [...here.values()],
  };
}

/** The database, naming the collection of every read that isn't batched. */
function watched(
  db: Firestore,
  after: (name: string) => Promise<void> = async () => undefined,
) {
  const reads: string[] = [];
  const query = (asked: Query, name: string): Query =>
    // SAFETY: the query methods the list uses, each the same query's own.
    ({
      where: (...by: Parameters<Query["where"]>) =>
        query(asked.where(...by), name),
      orderBy: (field: string, direction?: OrderByDirection) =>
        query(asked.orderBy(field, direction), name),
      limit: (limit: number) => query(asked.limit(limit), name),
      select: (...fields: string[]) => query(asked.select(...fields), name),
      get: async () => {
        reads.push(name);
        const found = await asked.get();
        await after(name);
        return found;
      },
    }) as Query;
  const collection = (base: CollectionReference, name: string) => ({
    ...query(base, name),
    doc: (id: string) => {
      const ref = base.doc(id);
      return {
        ...ref,
        parent: query(base, name),
        get: () => {
          reads.push(name);
          return ref.get();
        },
        collection: (child: string) => collection(ref.collection(child), child),
      };
    },
  });
  // SAFETY: only reads are replaced, by ones that hand back the same documents.
  const seen = {
    ...db,
    collection: (name: string) => collection(db.collection(name), name),
  } as Firestore;
  return { db: seen, reads };
}

/** Repeatable, so a failing sequence is the same one next time. */
function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32;
  };
}

describe("your list of projects", () => {
  it("reads no event, source or source fact again until something is written", async () => {
    const { db, koda, list } = await started();
    await attachSource(
      db,
      ana,
      koda,
      { kind: "repo", ref: REPO, countsPublicly: true },
      at(START),
    );
    const seen = watched(db);
    const under = async (time: number) => {
      seen.reads.length = 0;
      await list("ana", time, seen.db);
      return seen.reads.filter((name) => /^record(E|S|L|F)/u.test(name)).sort();
    };
    expect(await under(START)).toContain("recordEvents");
    expect(await under(START + MINUTE_MS)).toEqual([]);
    expect(await under(START + 5 * HOUR_MS)).toEqual([]);
    // Every six hours, the newest event of each project and nothing else.
    expect(await under(START + 8 * HOUR_MS)).toEqual([
      "recordEvents",
      "recordEvents",
    ]);
    await recordEvents(
      db,
      claude,
      koda,
      [{ clientId: "n", kind: "note", title: "Hello" }],
      at(START + 8 * HOUR_MS),
    );
    // Only the one written to, each thing once.
    expect(await under(START + 8.5 * HOUR_MS)).toEqual([
      "recordEvents",
      "recordFacts",
      "recordLatest",
      "recordSources",
      "recordState",
    ]);
    expect(await under(START + 8.9 * HOUR_MS)).toEqual([]);
  });

  it.each([1, 2, 3, 5, 7, 9])(
    "says what the project's own page says, to everyone on it, after every write and move of the clock (%i)",
    async (seed) => {
      const { db, values, koda, other, list, create } = await started();
      const dees = (await create("Dee's", personGrant("dee"))).id;
      const random = seeded(seed);
      const pick = <T>(from: readonly T[]) =>
        from[Math.floor(random() * from.length)]!;
      const dee = personGrant("dee");
      let clock = START;
      let n = 0;
      const attach = (ref: string, by = ana, id = koda) =>
        attachSource(
          db,
          by,
          id,
          {
            kind: ref === CHANNEL ? "package" : "repo",
            ref,
            countsPublicly: random() < 0.6,
          },
          at(clock),
        ).catch(() => undefined);
      const held = async () =>
        (
          await db
            .collection("projectRecords")
            .doc(koda)
            .collection("recordSources")
            .get()
        ).docs.map((d) => String(d.data()["id"]));
      const write = (
        grant: ActorGrant,
        event: Partial<EventInput>,
        id = koda,
      ) => {
        n += 1;
        return recordEvents(
          db,
          grant,
          id,
          [
            {
              clientId: `c${n}`,
              kind: "note",
              title: `Event ${n}`,
              at: at(
                clock - random() * pick([0.01, 3, 40]) * DAY_MS,
              ).toISOString(),
              ...event,
            },
          ],
          at(clock),
        );
      };
      const writes = {
        note: () => write(pick([ana, claude, agentCalled("Codex")]), {}),
        "a teammate's agent": () => write(agentCalled("Bo", "bo"), {}),
        "a claimed source": async () => {
          const id = pick(await held());
          return id && write(claude, { sourceId: id, title: "Says so" });
        },
        work: async () => {
          const id = pick(await held());
          const [wrote] = id
            ? await write(sourceAdapterGrant("ana", koda, id, "github"), {
                kind: pick(["commit", "deploy", "release"] as const),
                sourceId: id,
              })
            : [];
          if (wrote && random() < 0.2) {
            // Only stored history carries a picture on an event now.
            const path = `projectRecords/${koda}/recordEvents/${wrote.id}`;
            values.set(path, {
              ...values.get(path),
              data: { picture: `https://img.example.test/e${n}.png` },
            });
          }
        },
        facts: async () => {
          const id = pick([...(await held()), ...(await held()), "gone"]);
          await writeSourceFacts(db, ana, koda, {
            sourceId: id,
            kind: "repo",
            readAt: at(clock).toISOString(),
            lines: [],
            picture: pick([
              null,
              { url: `https://img.example.test/${n}.png`, source: REPO },
              { url: "http://img.example.test/plain.png", source: REPO },
            ]),
            values: {},
          });
        },
        attach: () => attach(pick([REPO, WAITING, CHANNEL])),
        detach: async () => {
          const id = pick(await held());
          return (
            id && random() < 0.4 && detachSource(db, ana, koda, id, at(clock))
          );
        },
        confirm: async () => {
          const id = pick(await held());
          return id && confirmSource(db, ana, koda, id, at(clock));
        },
        // Another project shows the same address is its own first.
        "taken elsewhere": async () => {
          const theirs = await attach(pick([WAITING, CHANNEL]), dee, dees);
          if (theirs?.proof) {
            await confirmSource(db, dee, dees, theirs.id, at(clock));
          } else if (theirs) {
            await detachSource(db, dee, dees, theirs.id, at(clock));
          }
        },
        "same address on both": () => attach(WAITING, ana, other),
        change: async () => {
          const { revision } = await loadProject(db, koda);
          await updateProject(
            db,
            ana,
            koda,
            {
              expectedRevision: revision,
              name: `Koda ${n}`,
              status: pick(["active", "paused"] as const),
            },
            at(clock),
          );
        },
      };
      // SAFETY: Object.keys of a literal this test just wrote.
      const names = Object.keys(writes) as (keyof typeof writes)[];
      const did = new Set<string>();
      await attach(REPO);
      for (let step = 0; step < 200; step += 1) {
        const name = random() < 0.35 ? "nothing" : pick(names);
        if (name !== "nothing") {
          await writes[name]();
        }
        clock += pick([0, MINUTE_MS, 31 * MINUTE_MS, DAY_MS, 15 * DAY_MS]);
        for (const uid of ["ana", "bo", "cy"]) {
          const where = `step ${step}: ${name}, for ${uid}`;
          const read = await list(uid, clock);
          expect(read?.map(({ view }) => view.id).sort(), where).toEqual(
            (uid === "ana" ? [koda, other] : [koda]).sort(),
          );
          for (const { view, role, here } of read ?? []) {
            const page = await fresh(db, view.id, uid, clock);
            expect({ view, role, here }, where).toEqual(page);
            did.add(here.length ? "agent" : "no agent");
            for (const source of view.sources) {
              did.add(
                source.confirm
                  ? source.confirm.taken
                    ? "taken"
                    : "waiting"
                  : "read",
              );
            }
            did.add(view.picture ? "picture" : "no picture").add(view.stage);
          }
        }
        expect(await list("mallory", clock)).toBeNull();
      }
      expect([...did]).toEqual(
        expect.arrayContaining([
          "waiting",
          "taken",
          "read",
          "picture",
          "live",
          "agent",
        ]),
      );
    },
  );

  it("lets go of a project the moment someone is off it, or it is gone", async () => {
    const { db, values, koda, list } = await started();
    expect(await list("bo", START)).toHaveLength(1);
    await changeProjectMembers(db, ana, koda, { remove: ["bo"] }, at(START));
    expect(await list("bo", START + 1)).toEqual([]);
    expect(await list("cy", START + 1)).toHaveLength(1);
    await deleteProject(db, ana, koda);
    expect(await list("cy", START + 2)).toEqual([]);
    expect([...values.keys()].filter((path) => path.includes(koda))).toEqual(
      [],
    );
  });

  it("keeps no picture for a project deleted while it was being read", async () => {
    const { db, values, koda, list } = await started();
    await attachSource(
      db,
      ana,
      koda,
      { kind: "repo", ref: REPO, countsPublicly: true },
      at(START),
    );
    await list("ana", START);
    await writeSourceFacts(db, ana, koda, {
      sourceId: "gone",
      kind: "repo",
      readAt: at(START).toISOString(),
      lines: [],
      picture: null,
      values: {},
    });
    let deleted = false;
    const racing = watched(db, async (name) => {
      if (name === "recordFacts" && !deleted) {
        deleted = true;
        await deleteProject(db, ana, koda);
      }
    }).db;
    await list("ana", START + 1, racing);
    expect(deleted).toBe(true);
    expect([...values.keys()].filter((path) => path.includes(koda))).toEqual(
      [],
    );
  });

  it.each([
    ["current", { body: "{" }],
    ["current", { body: '{"card":{}}' }],
    ["readings", { picture: "?" }],
    ["readings", { picture: { mark: 4 } }],
  ])(
    "reads one again when what was kept in %s can't be read",
    async (doc, bad) => {
      const { values, koda, list } = await started();
      const before = await list("ana", START);
      const path = `projectRecords/${koda}/recordState/${doc}`;
      values.set(path, { ...values.get(path), ...bad });
      expect(await list("ana", START)).toEqual(before);
    },
  );

  it("lists every project when one event or source can't be read, and keeps nothing read without it", async () => {
    const { db, values, koda, list } = await started();
    await recordEvents(
      db,
      claude,
      koda,
      [{ clientId: "n", kind: "note", title: "Hello" }],
      at(START),
    );
    const bad = `projectRecords/${koda}/recordEvents/bad`;
    values.set(bad, {
      ...[...values].find(([, value]) => value["title"] === "Hello")![1],
      id: "bad",
      kind: "from-a-newer-server",
      recordedAt: at(START + 1).toISOString(),
    });
    const listed = await list("ana", START + 2);
    expect(listed).toHaveLength(2);
    expect(
      listed?.find(({ view }) => view.id === koda)?.here.map(({ did }) => did),
    ).toEqual(["Hello"]);
    expect(await readPortfolio(db, ana, at(START + 2))).toHaveLength(2);
    expect(values.has(`projectRecords/${koda}/recordState/current`)).toBe(
      false,
    );
  });
});
