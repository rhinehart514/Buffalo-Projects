import { createHash } from "node:crypto";

import type { EventInput, RecordEvent, RecordSource } from "@buffalo/schema";
import type { DocumentData, Firestore } from "firebase-admin/firestore";
import { describe, expect, it } from "vitest";

import type { ActorGrant } from "./core";
import {
  readingsFrom,
  readProjectReadings,
  READINGS_VERSION,
} from "./readings";
import { keepReadings, keptReadings, type KeptEntry } from "./readingsCache";
import {
  addCommitAgents,
  keepSourcePrivate,
  writeSourceFacts,
} from "./sourceReadStore";
import {
  attachSource,
  changeBrief,
  changeProjectMembers,
  createProject,
  deleteProject,
  detachSource,
  loadProject,
  personGrant,
  recordEvents,
  setPublished,
  sourceAdapterGrant,
  updateProject,
} from "./store";

import { createFirestoreFixture } from "@/test/firestoreFixture";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const START = Date.parse("2026-12-14T15:00:00.000Z");
const ana = personGrant("ana");
const agent: ActorGrant = {
  actor: { kind: "agent", keyId: "k1", holderId: "ana", label: "Claude" },
  principalId: "ana",
  scopes: ["read", "record", "sources"],
  projectIds: null,
};
const keptPath = (id: string) => `projectRecords/${id}/recordState/readings`;

/** The database, counting every time a project's events are asked for. */
function countingEvents(db: Firestore) {
  const reads = { events: 0 };
  // SAFETY: only `collection` is replaced, by one that hands back the same documents.
  const counted = {
    ...db,
    collection: (name: string) => {
      const base = db.collection(name);
      return {
        ...base,
        doc: (id: string) => {
          const ref = base.doc(id);
          return {
            ...ref,
            collection: (child: string) => {
              reads.events += child === "recordEvents" ? 1 : 0;
              return ref.collection(child);
            },
          };
        },
      };
    },
  } as Firestore;
  return { counted, reads };
}

async function started() {
  const fixture = createFirestoreFixture();
  await fixture.db.collection("users").doc("ana").set({ githubLogin: "ana" });
  const project = await createProject(
    fixture.db,
    ana,
    { name: "Koda", line: "", status: "active" },
    new Date(START),
  );
  const attach = (
    kind: RecordSource["kind"],
    ref: string,
    countsPublicly: boolean,
    now = new Date(START),
  ) =>
    attachSource(
      fixture.db,
      ana,
      project.id,
      { kind, ref, countsPublicly },
      now,
    );
  const repo = await attach("repo", "https://github.com/ana/koda", true);
  return { ...fixture, projectId: project.id, attach, repo };
}

/** Repeatable, so a failing sequence is the same one next time. */
function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0;
    return state / 2 ** 32;
  };
}

describe("kept readings", () => {
  it("answers again without reading an event, until something is recorded", async () => {
    const { db, projectId, repo } = await started();
    const { counted, reads } = countingEvents(db);
    const now = new Date(START + HOUR);
    const read = () =>
      readProjectReadings(counted, ana, projectId, now, {
        privateSources: true,
      });
    const first = await read();
    expect(reads.events).toBeGreaterThan(0);
    reads.events = 0;
    expect(await read()).toEqual(first);
    expect(reads.events).toBe(0);

    await recordEvents(
      db,
      sourceAdapterGrant("ana", projectId, repo.id, "github"),
      projectId,
      [{ clientId: "c1", kind: "commit", title: "x", sourceId: repo.id }],
      now,
    );
    expect((await read()).measures.daysWorked).toBe(1);
    expect(reads.events).toBeGreaterThan(0);
  });

  it.each([1, 2, 3, 4, 5, 6])(
    "says what a fresh read says after every write of a random run (%i)",
    async (seed) => {
      const { db, values, projectId, attach, repo } = await started();
      const { counted, reads } = countingEvents(db);
      const random = seeded(seed);
      const pick = <T>(list: readonly T[]) =>
        list[Math.floor(random() * list.length)]!;
      const stripe = await attach("payments", "acct_1", false);
      const site = await attach("site", "https://koda.example.test", true);
      let clock = START;
      let n = 0;
      let deployed = false;
      const commits: EventInput[] = [];
      const now = () => new Date(clock);
      const write = (grant: ActorGrant, event: Partial<EventInput>) => {
        n += 1;
        const input = {
          clientId: `c${n}`,
          kind: "commit" as const,
          title: `Event ${n}`,
          ...event,
        };
        return recordEvents(db, grant, projectId, [input], now()).then(
          () => input,
        );
      };
      const reader = (
        source: RecordSource,
        adapter: "github" | "stripe" | "site",
      ) => sourceAdapterGrant("ana", projectId, source.id, adapter);
      // Mostly the past, sometimes before the window, sometimes a few minutes on.
      const when = () =>
        new Date(
          random() < 0.3
            ? clock + 4 * 60_000
            : clock - random() * pick([1, 10, 100]) * DAY,
        ).toISOString();
      const has = (id: string) =>
        values.has(`projectRecords/${projectId}/recordSources/${id}`);

      const writes = {
        commit: async () => {
          if (has(repo.id)) {
            commits.push(
              await write(reader(repo, "github"), {
                sourceId: repo.id,
                at: when(),
              }),
            );
          }
        },
        "commit agents": async () => {
          const input = commits.shift();
          if (input) {
            await addCommitAgents(db, reader(repo, "github"), projectId, [
              { ...input, data: { agents: ["Claude"] } },
            ]);
          }
        },
        release: async () =>
          has(repo.id) &&
          write(reader(repo, "github"), {
            kind: pick(["release", "deploy"] as const),
            sourceId: repo.id,
            at: when(),
          }),
        order: () =>
          write(reader(stripe, "stripe"), {
            kind: "order",
            sourceId: stripe.id,
            at: when(),
            data: { amount: 20, currency: "USD", live: true },
          }),
        check: () =>
          write(reader(site, "site"), {
            kind: "check",
            sourceId: site.id,
            at: when(),
            data: { name: "home", result: pick(["pass", "fail"]) },
          }),
        focus: () => write(agent, { kind: "focus", data: { paths: [] } }),
        reported: async () => {
          if (!deployed) {
            await attach("tool", "https://tool.example.test", true, now());
            deployed = true;
          }
          const tool = [...values.values()].find((v) => v["kind"] === "tool");
          await write(agent, { sourceId: String(tool?.["id"]), at: when() });
        },
        detach: () => detachSource(db, ana, projectId, repo.id, now()),
        attach: () =>
          attach("repo", "https://github.com/ana/koda", true, now()),
        private: async () =>
          has(repo.id) && keepSourcePrivate(db, projectId, repo.id),
        facts: () =>
          writeSourceFacts(db, ana, projectId, {
            sourceId: site.id,
            kind: "site",
            readAt: now().toISOString(),
            lines: [],
            picture: null,
            values: {},
          }),
        status: async () => {
          const { revision } = await loadProject(db, projectId);
          await updateProject(
            db,
            ana,
            projectId,
            {
              expectedRevision: revision,
              status: pick(["active", "paused"] as const),
            },
            now(),
          );
        },
        brief: async () =>
          changeBrief(
            db,
            ana,
            projectId,
            {
              op: "write",
              section: "problem",
              text: `Line ${n}`,
              expectedVersion: (await loadProject(db, projectId)).brief.version,
            },
            now(),
          ),
        publish: async () => {
          const ids = [...values.entries()]
            .filter(([path]) => path.includes("/recordEvents/"))
            .map(([, event]) => String(event["id"]));
          await setPublished(
            db,
            ana,
            projectId,
            [pick(ids)],
            random() < 0.5,
            now(),
          );
        },
        members: () =>
          changeProjectMembers(
            db,
            ana,
            projectId,
            random() < 0.5 ? { add: { ben: "viewer" } } : { remove: ["ben"] },
            now(),
          ),
        nothing: async () => undefined,
      };
      const evidence = () =>
        JSON.stringify(
          [...values.entries()].filter(([path]) =>
            /\/record(?:Events|Latest|Sources|Facts)\//u.test(path),
          ),
        );
      const mark = () => {
        const kept = values.get(keptPath(projectId));
        return `${kept?.["mark"]}+${kept?.["facts"]}`;
      };

      // SAFETY: Object.keys of a literal this test just wrote.
      const names = Object.keys(writes) as (keyof typeof writes)[];
      names.push("nothing", "nothing");
      let answeredFromKept = 0;
      for (let step = 0; step < 90; step += 1) {
        clock += pick([1_000, 60_000, 20 * 60_000, 3 * HOUR, 11 * HOUR]);
        const before = { evidence: evidence(), mark: mark() };
        const name = pick(names);
        await writes[name]();
        // Whatever changed what a reading is made of also dropped it.
        if (evidence() !== before.evidence) {
          expect(mark(), name).not.toBe(before.mark);
        }
        for (const privateSources of [true, false]) {
          const options = {
            privateSources,
            since: pick([
              null,
              new Date(clock - HOUR).toISOString(),
              new Date(clock - 40 * DAY).toISOString(),
            ]),
          };
          reads.events = 0;
          const answered = await readProjectReadings(
            counted,
            ana,
            projectId,
            now(),
            options,
          );
          answeredFromKept += reads.events === 0 ? 1 : 0;
          const kept = values.get(keptPath(projectId));
          values.delete(keptPath(projectId));
          const fresh = await readProjectReadings(
            db,
            ana,
            projectId,
            now(),
            options,
          );
          if (kept) {
            values.set(keptPath(projectId), kept);
          }
          expect(answered, `step ${step}: ${name}`).toEqual(fresh);
        }
      }
      expect(answeredFromKept).toBeGreaterThan(5);
    },
  );

  it("keeps a private source's evidence from anyone shown the project, and asks who may read each time", async () => {
    const { db, values, projectId, attach } = await started();
    const stripe = await attach("payments", "acct_1", false);
    const now = new Date(START + HOUR);
    await recordEvents(
      db,
      sourceAdapterGrant("ana", projectId, stripe.id, "stripe"),
      projectId,
      [
        {
          clientId: "o1",
          kind: "order",
          title: "Secret order",
          sourceId: stripe.id,
          data: { amount: 900, currency: "USD", live: true },
        },
      ],
      now,
    );
    const own = await readProjectReadings(db, ana, projectId, now, {
      privateSources: true,
    });
    expect(JSON.stringify(own)).toContain("Secret order");
    // Asked twice: worked out, then kept.
    for (let i = 0; i < 2; i += 1) {
      const shown = await readProjectReadings(db, ana, projectId, now);
      expect(JSON.stringify(shown)).not.toContain("Secret order");
      expect(shown.connected).not.toContain("payments");
    }
    const kept = values.get(keptPath(projectId));
    expect(JSON.stringify(kept?.["own"])).toContain("Secret order");
    expect(JSON.stringify(kept?.["shown"])).not.toContain("Secret order");
    await expect(
      readProjectReadings(db, personGrant("mallory"), projectId, now, {
        privateSources: true,
      }),
    ).rejects.toMatchObject({ code: "not-found" });
  });

  it("reads it all again after six hours, even if a write left no mark", async () => {
    const { db, values, projectId, repo } = await started();
    const worked = async (after: number) =>
      (
        await readProjectReadings(db, ana, projectId, new Date(START + after), {
          privateSources: true,
        })
      ).measures.daysWorked;
    await recordEvents(
      db,
      sourceAdapterGrant("ana", projectId, repo.id, "github"),
      projectId,
      [{ clientId: "c", kind: "commit", title: "x", sourceId: repo.id }],
      new Date(START),
    );
    expect(await worked(1_000)).toBe(1);
    // Behind the writer's back, as nothing in the app can.
    for (const path of [...values.keys()]) {
      if (path.includes("/recordEvents/")) {
        values.delete(path);
      }
    }
    expect(await worked(6 * HOUR)).toBe(1);
    expect(await worked(6 * HOUR + 1_000)).toBe(0);
  });

  it("answers an old `since` in full on a project with more arrivals than it keeps", async () => {
    const { db, projectId, repo } = await started();
    for (let i = 0; i < 130; i += 1) {
      await recordEvents(
        db,
        sourceAdapterGrant("ana", projectId, repo.id, "github"),
        projectId,
        [{ clientId: `c${i}`, kind: "commit", title: "x", sourceId: repo.id }],
        new Date(START + i * 1_000),
      );
    }
    const { counted, reads } = countingEvents(db);
    const now = new Date(START + HOUR);
    const arrived = async (since: number) => {
      reads.events = 0;
      const { arrived: found } = await readProjectReadings(
        counted,
        ana,
        projectId,
        now,
        { privateSources: true, since: new Date(since).toISOString() },
      );
      return { progress: found?.progress ?? 0, fresh: reads.events > 0 };
    };
    expect(await arrived(START - 1)).toEqual({ progress: 130, fresh: true });
    expect(await arrived(START - 1)).toEqual({ progress: 130, fresh: true });
    // The 30th and older are cut: right at the cut is still answered.
    expect(await arrived(START + 29_000)).toEqual({
      progress: 100,
      fresh: false,
    });
    expect(await arrived(START + 28_000)).toEqual({
      progress: 101,
      fresh: true,
    });
  });
});

describe("two servers at once", () => {
  const entry = (asOf: number, extra: Partial<KeptEntry> = {}): KeptEntry => ({
    version: READINGS_VERSION,
    day: "2026-12-14",
    status: "active",
    from: 0,
    until: null,
    asOf,
    body: `"${asOf}"`,
    ...extra,
  });

  it("keeps nothing read before a write that landed since", async () => {
    const { db, projectId } = await started();
    const seen = await keptReadings(db, projectId, "own");
    await recordEvents(
      db,
      agent,
      projectId,
      [{ clientId: "n", kind: "note", title: "x" }],
      new Date(START),
    );
    await keepReadings(db, projectId, "own", seen, entry(1));
    expect((await keptReadings(db, projectId, "own")).entry).toBeNull();
  });

  it("shows nothing read before source facts that landed since", async () => {
    const { db, projectId, repo } = await started();
    const seen = await keptReadings(db, projectId, "own");
    await writeSourceFacts(db, ana, projectId, {
      sourceId: repo.id,
      kind: "repo",
      readAt: new Date(START).toISOString(),
      lines: [],
      picture: null,
      values: {},
    });
    await keepReadings(db, projectId, "own", seen, entry(1));
    expect((await keptReadings(db, projectId, "own")).entry).toBeNull();
  });

  it("keeps nothing anyone sees from before a write, though it lands after newer readings", async () => {
    const { db, projectId } = await started();
    const early = await keptReadings(db, projectId, "own");
    await recordEvents(
      db,
      agent,
      projectId,
      [{ clientId: "n", kind: "note", title: "x" }],
      new Date(START),
    );
    const seen = await keptReadings(db, projectId, "own");
    await keepReadings(db, projectId, "own", seen, entry(2));
    await keepReadings(db, projectId, "shown", seen, entry(5));
    await keepReadings(db, projectId, "own", early, entry(1));
    expect((await keptReadings(db, projectId, "own")).entry).toBeNull();
    expect((await keptReadings(db, projectId, "shown")).entry?.asOf).toBe(5);
  });

  it("keeps the readings of a project nothing has marked yet, until something does", async () => {
    const { db, values, projectId } = await started();
    values.delete(keptPath(projectId));
    const seen = await keptReadings(db, projectId, "own");
    await keepReadings(db, projectId, "own", seen, entry(1));
    expect((await keptReadings(db, projectId, "own")).entry?.asOf).toBe(1);
    await recordEvents(
      db,
      agent,
      projectId,
      [{ clientId: "n", kind: "note", title: "x" }],
      new Date(START),
    );
    await keepReadings(db, projectId, "own", seen, entry(2));
    expect((await keptReadings(db, projectId, "own")).entry).toBeNull();
  });

  it("answers a server whose clock is behind with what it had seen by then", async () => {
    const { db, projectId, repo } = await started();
    const at = new Date(START + 2 * 60_000);
    await recordEvents(
      db,
      sourceAdapterGrant("ana", projectId, repo.id, "github"),
      projectId,
      [{ clientId: "c", kind: "commit", title: "x", sourceId: repo.id }],
      at,
    );
    const worked = async (now: number) =>
      (await readProjectReadings(db, ana, projectId, new Date(now))).measures
        .daysWorked;
    expect(await worked(at.getTime() + 1_000)).toBe(1);
    expect(await worked(at.getTime() - 1_000)).toBe(0);
  });

  it("deletes with the project, and a read still running can't bring it back", async () => {
    const { db, values, projectId } = await started();
    await readProjectReadings(db, ana, projectId, new Date(START));
    expect(values.get(keptPath(projectId))).toHaveProperty("shown");
    const seen = await keptReadings(db, projectId, "own");
    await deleteProject(db, ana, projectId);
    await keepReadings(db, projectId, "own", seen, entry(9));
    expect(values.has(keptPath(projectId))).toBe(false);
    // Nothing had marked it yet when this one looked.
    const unmarked = { exists: false, mark: null, entry: null };
    await keepReadings(db, projectId, "own", unmarked, entry(9));
    expect(
      [...values.keys()].filter((path) => path.includes(projectId)),
    ).toEqual([]);
  });
});

it.each(["facts", "private"] as const)(
  "leaves nothing of a deleted project when a nightly write (%s) and a read both outlive it",
  async (kind) => {
    const { db, values, projectId, repo } = await started();
    await readProjectReadings(db, ana, projectId, new Date(START));
    // The read has looked, and is still working.
    const seen = await keptReadings(db, projectId, "own");
    const gone = () => deleteProject(db, ana, projectId);
    // SAFETY: the project goes just before the nightly write lands, however it writes.
    const racing = {
      ...db,
      batch: () => {
        const batch = db.batch();
        return {
          ...batch,
          commit: () => gone().then(() => batch.commit()),
        };
      },
      runTransaction: (
        ...[operation]: Parameters<Firestore["runTransaction"]>
      ) => gone().then(() => db.runTransaction(operation)),
    } as Firestore;
    const write =
      kind === "facts"
        ? writeSourceFacts(racing, ana, projectId, {
            sourceId: repo.id,
            kind: "repo",
            readAt: new Date(START).toISOString(),
            lines: [],
            picture: null,
            values: {},
          })
        : keepSourcePrivate(racing, projectId, repo.id);
    await write.catch(() => undefined);
    await keepReadings(db, projectId, "own", seen, {
      version: READINGS_VERSION,
      day: "2026-12-14",
      status: "active",
      from: 0,
      until: null,
      asOf: START,
      body: "{}",
    });
    expect(
      [...values.keys()].filter((path) => path.includes(projectId)),
    ).toEqual([]);
  },
);

it("bumps READINGS_VERSION when what readings say changes", () => {
  const now = new Date(START);
  const source = (id: string, kind: RecordSource["kind"]): RecordSource => ({
    id,
    projectId: "p1",
    kind,
    key: `${kind}:${id}`,
    label: id,
    url: null,
    countsPublicly: kind !== "payments",
    attachedBy: { kind: "person", id: "ana" },
    attachedAt: "2026-09-01T00:00:00.000Z",
  });
  const kinds: readonly [RecordEvent["kind"], string, DocumentData | null][] = [
    ["commit", "repo", { agents: ["Claude"] }],
    ["commit", "repo", null],
    ["deploy", "repo", null],
    ["release", "repo", null],
    ["check", "site", { name: "home", result: "pass", simulated: false }],
    ["measure", "stats", { name: "people reached", value: 40, unit: "" }],
    ["order", "money", { amount: 20, currency: "USD", live: true }],
  ];
  const events = Array.from({ length: 70 }, (_, i): RecordEvent => {
    const [kind, sourceId, data] = kinds[i % kinds.length]!;
    const at = new Date(START - i * 26 * HOUR).toISOString();
    return {
      id: `e${i}`,
      projectId: "p1",
      kind,
      title: `Event ${i}`,
      body: null,
      at,
      recordedAt: at,
      actor: { kind: "source", sourceId, adapter: "github" },
      holderId: null,
      sourceId,
      url: null,
      data,
      contentHash: "0".repeat(64),
      supersedeKey: null,
      loopId: null,
      expiresAt: null,
      published: false,
    };
  });
  const sources = [
    source("repo", "repo"),
    source("site", "site"),
    source("stats", "analytics"),
    source("money", "payments"),
  ];
  const said = [true, false].flatMap((privateSources) => [
    readingsFrom(sources, events, now, { privateSources }),
    readingsFrom(sources, events.slice(30), now, { privateSources }),
  ]);
  const digest = createHash("sha256")
    .update(JSON.stringify(said))
    .digest("hex")
    .slice(0, 16);
  expect(
    { version: READINGS_VERSION, digest },
    "Readings changed: bump READINGS_VERSION in readings.ts, then put both here, or readings kept before the deploy show for up to six hours",
  ).toEqual({ version: 2, digest: "ae50d7e4f9c7ccae" });
});
