import { createHash } from "node:crypto";

import {
  EVENT_KIND_RULES,
  type EventInput,
  type RecordEvent,
  type RecordProject,
  type RecordSource,
} from "@buffalo/schema";
import type {
  CollectionReference,
  Firestore,
  OrderByDirection,
  Query,
} from "firebase-admin/firestore";
import { describe, expect, it } from "vitest";

import { foldFacts, type ActorGrant } from "./core";
import { FOLD_VERSION, foldNow, keepFold } from "./foldStore";
import { listCardOf } from "./listCard";
import { writeSourceFacts } from "./sourceReadStore";
import {
  attachSource,
  createProject,
  deleteProject,
  detachSource,
  loadProject,
  personGrant,
  readBrief,
  readPortfolio,
  recordEvents,
  sourceAdapterGrant,
  updateProject,
} from "./store";

import { createFirestoreFixture } from "@/test/firestoreFixture";
import { buffaloEpoch, calendarDay } from "@/time/buffaloDate";
import { DAY_MS, HOUR_MS, MINUTE_MS } from "@/time/duration";

const START = Date.parse("2026-10-20T15:00:00.000Z");
const ana = personGrant("ana");
const agentCalled = (label: string): ActorGrant => ({
  actor: { kind: "agent", keyId: `k-${label}`, holderId: "ana", label },
  principalId: "ana",
  scopes: ["read", "record", "sources"],
  projectIds: null,
});
const claude = agentCalled("Claude");
const at = (time: number) => new Date(time);
const statePath = (id: string, doc: "current" | "trend" | "readings") =>
  `projectRecords/${id}/recordState/${doc}`;

/** The database, counting every trip to it: a read of one thing, or of many at once. */
function countingTrips(db: Firestore) {
  const trips = { one: 0, batched: 0 };
  const query = (asked: Query): Query =>
    // SAFETY: the query methods the record uses, each the same query's own.
    ({
      where: (...by: Parameters<Query["where"]>) => query(asked.where(...by)),
      orderBy: (field: string, direction?: OrderByDirection) =>
        query(asked.orderBy(field, direction)),
      limit: (limit: number) => query(asked.limit(limit)),
      select: (...fields: string[]) => query(asked.select(...fields)),
      get: () => {
        trips.one += 1;
        return asked.get();
      },
    }) as Query;
  const collection = (base: CollectionReference) => ({
    ...query(base),
    doc: (id: string) => {
      const ref = base.doc(id);
      return {
        ...ref,
        get: () => {
          trips.one += 1;
          return ref.get();
        },
        collection: (child: string) => collection(ref.collection(child)),
      };
    },
  });
  // SAFETY: only reads are replaced, by ones that hand back the same documents.
  const counted = {
    ...db,
    collection: (name: string) => collection(db.collection(name)),
    getAll: (...refs: Parameters<Firestore["getAll"]>) => {
      trips.batched += 1;
      return db.getAll(...refs);
    },
  } as Firestore;
  return { counted, trips };
}

async function started(count = 1) {
  const fixture = createFirestoreFixture();
  await fixture.db.collection("users").doc("ana").set({ githubLogin: "ana" });
  const projects = [];
  for (let i = 0; i < count; i += 1) {
    projects.push(
      await createProject(
        fixture.db,
        ana,
        { name: `Project ${i}`, line: "", status: "active" },
        at(START),
      ),
    );
  }
  const projectId = projects[0]!.id;
  const attach = (kind: RecordSource["kind"], ref: string, now = at(START)) =>
    attachSource(
      fixture.db,
      ana,
      projectId,
      { kind, ref, countsPublicly: true },
      now,
    );
  const note = (grant: ActorGrant, time: number, id = projectId) =>
    recordEvents(
      fixture.db,
      grant,
      id,
      [{ clientId: `n${time}`, kind: "note", title: "x" }],
      at(time),
    );
  const only = async (time: number) =>
    (await readPortfolio(fixture.db, ana, at(time)))[0]!;
  return { ...fixture, projectId, projects, attach, note, only };
}

/** Repeatable, so a failing sequence is the same one next time. */
function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0;
    return state / 2 ** 32;
  };
}

describe("a list of projects", () => {
  it("takes two trips however many there are, until one is written to, and asks each for its newest event every six hours", async () => {
    const { db, note } = await started(12);
    await readPortfolio(db, ana, at(START));
    const { counted, trips } = countingTrips(db);
    const read = async (time: number) => {
      Object.assign(trips, { one: 0, batched: 0 });
      await readPortfolio(counted, ana, at(time));
      return { ...trips };
    };
    // The list itself, then every kept state at once.
    const kept = { one: 1, batched: 1 };
    expect(await read(START + HOUR_MS)).toEqual(kept);
    expect(await read(START + 6 * HOUR_MS - 1)).toEqual(kept);
    // Then each is asked for its newest event, nothing more, and on a new day.
    const looked = { one: 13, batched: 2 };
    expect(await read(START + 6 * HOUR_MS)).toEqual(looked);
    expect(await read(START + 8 * HOUR_MS)).toEqual(kept);
    const tomorrow = START + DAY_MS;
    expect(await read(tomorrow)).toEqual(looked);
    expect(await read(tomorrow + HOUR_MS)).toEqual(kept);

    await note(claude, tomorrow + 2 * HOUR_MS);
    // One folds again: its sources, events, latest and trend, and that it is still there before each write.
    expect(await read(tomorrow + 3 * HOUR_MS)).toEqual({ one: 7, batched: 1 });
    expect(await read(tomorrow + 4 * HOUR_MS)).toEqual(kept);
  });

  it("isn't dropped by the nightly reader finding nothing new", async () => {
    const { db, projectId, attach, only } = await started();
    const site = await attach("site", "https://koda.example.test");
    await only(START);
    await writeSourceFacts(db, ana, projectId, {
      sourceId: site.id,
      kind: "site",
      readAt: at(START + HOUR_MS).toISOString(),
      lines: [],
      picture: null,
      values: {},
    });
    const { counted, trips } = countingTrips(db);
    await readPortfolio(counted, ana, at(START + 2 * HOUR_MS));
    expect(trips).toEqual({ one: 1, batched: 1 });
  });

  it.each([1, 2, 3, 4, 5, 6])(
    "says what a fresh fold says after every write and every move of the clock (%i)",
    async (seed) => {
      const { db, values, projectId, attach } = await started(2);
      const random = seeded(seed);
      const pick = <T>(list: readonly T[]) =>
        list[Math.floor(random() * list.length)]!;
      const repo = await attach("repo", "https://github.com/ana/koda");
      let clock = START;
      let n = 0;
      const write = (grant: ActorGrant, event: Partial<EventInput>) => {
        n += 1;
        return recordEvents(
          db,
          grant,
          projectId,
          [{ clientId: `c${n}`, kind: "note", title: `Event ${n}`, ...event }],
          at(clock),
        );
      };
      // Mostly the past; sometimes a few minutes on, over midnight at times.
      const when = () =>
        at(
          random() < 0.3
            ? clock + 4 * MINUTE_MS
            : clock - random() * pick([1, 10, 40]) * DAY_MS,
        ).toISOString();
      const writes = {
        nothing: async () => undefined,
        note: () => write(pick([ana, claude]), { at: when() }),
        focus: () =>
          write(agentCalled(pick(["Claude", "Codex"])), {
            kind: "focus",
            data: { paths: [] },
          }),
        commit: async () =>
          values.has(`projectRecords/${projectId}/recordSources/${repo.id}`) &&
          write(sourceAdapterGrant("ana", projectId, repo.id, "github"), {
            kind: pick(["commit", "deploy"] as const),
            sourceId: repo.id,
            at: when(),
          }),
        check: () =>
          write(claude, {
            kind: "check",
            at: when(),
            data: {
              name: pick(["seo", "smoke"]),
              result: pick(["pass", "fail"]),
            },
          }),
        measure: () =>
          write(ana, {
            kind: "measure",
            data: { name: "users", value: n, unit: "" },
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
            at(clock),
          );
        },
        detach: () => detachSource(db, ana, projectId, repo.id, at(clock)),
        attach: () => attach("repo", "https://github.com/ana/koda", at(clock)),
        "open it": () => readBrief(db, ana, projectId, at(clock)),
      };
      // SAFETY: Object.keys of a literal this test just wrote.
      const names = Object.keys(writes) as (keyof typeof writes)[];
      const midnight = (days: number) =>
        buffaloEpoch(calendarDay(at(clock + days * DAY_MS)), "00:00");
      const moves = {
        "not at all": () => clock,
        "a server a little behind": () => clock - 90_000,
        "a minute": () => clock + MINUTE_MS,
        "past the old five minutes": () => clock + 6 * MINUTE_MS,
        "a focus lapses": () => clock + 30 * MINUTE_MS,
        "an agent's day ends": () => clock + DAY_MS,
        "a second to midnight in Buffalo": () => midnight(1) - 1_000,
        "midnight in Buffalo": () => midnight(1),
        "midnight UTC": () => (Math.floor(clock / DAY_MS) + 1) * DAY_MS,
        "a week": () => clock + 7 * DAY_MS,
        "two weeks": () => clock + 14 * DAY_MS + 1,
        "the clocks change": () => {
          const next = CLOCK_CHANGES.find((change) => change > clock);
          return next ? next + pick([-1, 0, HOUR_MS]) : clock;
        },
      };
      // SAFETY: Object.keys of a literal this test just wrote.
      const ways = Object.keys(moves) as (keyof typeof moves)[];
      let answeredFromKept = 0;
      for (let step = 0; step < 80; step += 1) {
        const name = random() < 0.5 ? "nothing" : pick(names);
        await writes[name]();
        const way = pick(ways);
        clock = moves[way]();
        // The same database without what was kept: what a fresh fold says.
        const before = new Map(values);
        const kept = values.get(statePath(projectId, "current"));
        values.delete(statePath(projectId, "current"));
        const fresh = await readPortfolio(db, ana, at(clock));
        const freshDays = values.get(statePath(projectId, "trend"));
        values.clear();
        before.forEach((value, path) => values.set(path, value));

        const { counted, trips } = countingTrips(db);
        const answered = await readPortfolio(counted, ana, at(clock));
        answeredFromKept += kept && trips.one <= 3 ? 1 : 0;
        const where = `step ${step}: ${name}, then ${way}`;
        expect(answered, where).toEqual(fresh);
        expect(values.get(statePath(projectId, "trend")), where).toEqual(
          freshDays,
        );
      }
      expect(answeredFromKept).toBeGreaterThan(20);
    },
  );
});

/** When Buffalo's clocks change, over the run of dates above. */
const CLOCK_CHANGES = [
  "2026-11-01T06:00:00.000Z",
  "2027-03-14T07:00:00.000Z",
  "2027-11-07T06:00:00.000Z",
  "2028-03-12T07:00:00.000Z",
].map((instant) => Date.parse(instant));

describe("what time alone changes, with nothing recorded", () => {
  it("drops an agent from who is on it when its focus lapses, and a day after its last note", async () => {
    const { db, projectId, note, only } = await started();
    await note(agentCalled("Codex"), START);
    await recordEvents(
      db,
      claude,
      projectId,
      [{ clientId: "f", kind: "focus", title: "x", data: { paths: [] } }],
      at(START),
    );
    const on = async (time: number) =>
      (await only(time)).state.activeAgents.map(({ label }) => label).sort();
    expect(await on(START + 30 * MINUTE_MS - 1)).toEqual(["Claude", "Codex"]);
    expect(await on(START + 30 * MINUTE_MS)).toEqual(["Codex"]);
    expect(await on(START + DAY_MS - 1)).toEqual(["Codex"]);
    expect(await on(START + DAY_MS)).toEqual([]);
  });

  it("goes quiet two weeks after the last thing moved, to the millisecond", async () => {
    const { note, only } = await started();
    await note(ana, START);
    const quiet = async (time: number) => {
      const { state } = await only(time);
      return [state.quiet, state.attention.map(({ why }) => why)];
    };
    expect(await quiet(START + 14 * DAY_MS)).toEqual([false, []]);
    expect(await quiet(START + 14 * DAY_MS + 1)).toEqual([true, ["quiet"]]);
  });

  it("moves the two weeks of activity along at midnight UTC, and gives each day looked at its trend line", async () => {
    const { note, only } = await started();
    await note(ana, START);
    const midnight = Math.ceil(START / DAY_MS) * DAY_MS;
    expect((await only(midnight - 1)).state.activity.at(-1)).toBe(1);
    const { state, trend } = await only(midnight);
    expect(state.activity.slice(-2)).toEqual([1, 0]);
    expect(trend.map(({ day, activity }) => [day, activity])).toEqual([
      ["2026-10-20", 1],
      ["2026-10-21", 0],
    ]);
    expect((await only(midnight + 13 * DAY_MS)).state.activity).toEqual(
      Array.from({ length: 14 }, () => 0),
    );
  });

  it("holds for every kind: only an agent's focus lapses", () => {
    // foldFacts leaves anything that lapses to `seen`. Another kind needs its own place there.
    expect(
      Object.entries(EVENT_KIND_RULES)
        .filter(([, rule]) => rule.ttlMinutes)
        .map(([kind]) => kind),
    ).toEqual(["focus"]);
  });
});

describe("a kept state", () => {
  /** What a server that knows nothing of kept states leaves behind: the event alone. */
  async function writtenElsewhere(
    { values, seed, projectId, note }: Awaited<ReturnType<typeof started>>,
    time: number,
  ) {
    const marked = values.get(statePath(projectId, "readings"));
    await note(claude, time);
    seed(statePath(projectId, "readings"), marked ?? {});
  }

  it("shows a write by a server that only knows the readings mark at once", async () => {
    const setup = await started();
    const { seed, projectId, only } = setup;
    await only(START);
    await writtenElsewhere(setup, START + MINUTE_MS);
    seed(statePath(projectId, "readings"), { mark: "theirs" });
    expect((await only(START + 2 * MINUTE_MS)).state.activeAgents).toHaveLength(
      1,
    );
  });

  it("shows an event that skipped the mark within six hours, and at midnight UTC", async () => {
    const midnight = Math.ceil(START / DAY_MS) * DAY_MS;
    for (const [from, seenBy] of [
      [START, START + 6 * HOUR_MS],
      [midnight - HOUR_MS, midnight],
    ] as const) {
      const setup = await started();
      await setup.only(from);
      await writtenElsewhere(setup, from + MINUTE_MS);
      expect((await setup.only(seenBy)).state.activeAgents).toHaveLength(1);
    }
  });

  it("shows anything else that skipped the mark within a week, however often it is looked at", async () => {
    const { seed, projectId, attach, only } = await started();
    const site = await attach("site", "https://koda.example.test");
    await only(START);
    // No event says so: only a hand in the database could.
    seed(`projectRecords/${projectId}/recordSources/${site.id}`, {
      ...site,
      label: "Renamed",
    });
    const labels = async (time: number) =>
      (await only(time)).state.sources.map(({ label }) => label);
    for (let hours = 5; hours < 7 * 24; hours += 5) {
      await labels(START + hours * HOUR_MS);
    }
    expect(await labels(START + 7 * DAY_MS)).toEqual(["Renamed"]);
  });

  it("is made only of what can't be written without the mark", async () => {
    const { db, projectId } = await started();
    const read = new Set<string>();
    // SAFETY: only `collection` is replaced, by one that notes its name.
    const noting = {
      ...db,
      collection: (name: string) => {
        const base = db.collection(name);
        return {
          ...base,
          doc: (id: string) => {
            const ref = base.doc(id);
            return {
              ...ref,
              get: () => {
                read.add(name);
                return ref.get();
              },
              collection: (child: string) => {
                read.add(child);
                return ref.collection(child);
              },
            };
          },
        };
      },
    } as Firestore;
    await foldNow(noting, await loadProject(db, projectId), at(START));
    // Its own trend, and whether the project is still there to keep it for.
    read.delete("recordState");
    read.delete("projectRecords");
    expect([...read].sort()).toEqual([
      "recordEvents",
      "recordLatest",
      "recordSources",
    ]);
    for (const name of read) {
      await expect(
        db.doc(`projectRecords/${projectId}/${name}/x`).set({ a: 1 }),
        `${name}: add it to EVIDENCE in evidenceStore.ts, so a write to it leaves the mark`,
      ).rejects.toThrow("evidenceWriter()");
    }
  });

  it("holds nothing the project document says: its name, status, age and people are read every time", async () => {
    const { db, seed, values, projectId, note, only } = await started();
    await note(ana, START);
    const time = START + 15 * DAY_MS;
    expect((await only(time)).state.quiet).toBe(true);
    const path = `projectRecords/${projectId}`;
    const change = (fields: Partial<RecordProject>) =>
      seed(path, { ...values.get(path), ...fields });
    const mark = values.get(statePath(projectId, "readings"));
    // Straight into the document: nothing here leaves a mark, and nothing has to.
    change({ status: "paused", name: "Renamed" });
    const paused = await only(time);
    expect([paused.state.quiet, paused.project.name]).toEqual([
      false,
      "Renamed",
    ]);
    const ben = () => readPortfolio(db, personGrant("ben"), at(time));
    expect(await ben()).toEqual([]);
    const stored = await loadProject(db, projectId);
    change({
      memberIds: ["ana", "ben"],
      members: { ...stored.members, ben: "viewer" },
    });
    expect(await ben()).toHaveLength(1);
    change({ memberIds: ["ana"], members: stored.members });
    expect(await ben()).toEqual([]);
    expect(values.get(statePath(projectId, "readings"))).toEqual(mark);
  });

  /** The database, with `first` run before a project's trend is read: by then a fold has its events. */
  const beforeTrend = (db: Firestore, first: () => Promise<void>) =>
    // SAFETY: only the trend document's `get` is replaced.
    ({
      ...db,
      collection: (name: string) => {
        const base = db.collection(name);
        return {
          ...base,
          doc: (id: string) => ({
            ...base.doc(id),
            collection: (child: string) => {
              const under = base.doc(id).collection(child);
              return {
                ...under,
                doc: (doc: string) => {
                  const ref = under.doc(doc);
                  return doc === "trend"
                    ? { ...ref, get: () => first().then(() => ref.get()) }
                    : ref;
                },
              };
            },
          }),
        };
      },
    }) as Firestore;

  it("is never good for a write that landed while it was being folded", async () => {
    const { db, note, only } = await started();
    const racing = beforeTrend(db, async () => {
      await note(claude, START + 1);
    });
    const [during] = await readPortfolio(racing, ana, at(START + 2));
    expect(during!.state.activeAgents).toEqual([]);
    expect((await only(START + 3)).state.activeAgents).toHaveLength(1);
  });

  it("isn't kept when its days couldn't be read, so they come back", async () => {
    const { db, note, only } = await started();
    await note(ana, START);
    const failing = beforeTrend(db, () =>
      Promise.reject(new Error("unavailable")),
    );
    const [row] = await readPortfolio(failing, ana, at(START + 1));
    expect(row!.trend).toEqual([]);
    expect((await only(START + 2)).trend).toHaveLength(1);
  });

  it.each(["{", "null", "{}", '{"day":"2026-10-20","newest":null,"trend":[]}'])(
    "folds again when what was kept can't be read: %s",
    async (body) => {
      const { db, values, projectId, note, only } = await started(2);
      await note(claude, START);
      const before = await only(START + 1);
      const path = statePath(projectId, "current");
      values.set(path, { ...values.get(path), body });
      expect(await readPortfolio(db, ana, at(START + 1))).toHaveLength(2);
      expect(await only(START + 1)).toEqual(before);
      expect(values.get(path)?.["body"]).not.toBe(body);
    },
  );

  const left = (values: Map<string, unknown>, id: string) =>
    [...values.keys()].filter((path) => path.includes(id));

  it("isn't left behind by a fold still running when its project is deleted", async () => {
    const { db, values, projectId, note } = await started();
    await note(claude, START);
    const racing = beforeTrend(db, () => deleteProject(db, ana, projectId));
    await readPortfolio(racing, ana, at(START + 1));
    expect(left(values, projectId)).toEqual([]);
  });

  it("isn't left behind when a nightly write brings the mark back before the fold is kept", async () => {
    const { db, seed, values, projectId, note } = await started();
    await note(claude, START);
    const project = await loadProject(db, projectId);
    const { fold } = await foldNow(db, project, at(START + 1));
    await deleteProject(db, ana, projectId);
    const mark = statePath(projectId, "readings");
    seed(mark, { mark: "back" });
    await keepFold(db, projectId, fold, "back");
    expect(left(values, projectId)).toEqual([mark]);
  });

  it("isn't left behind by the first look of a day when its project is deleted", async () => {
    const { db, values, projectId, only } = await started();
    await only(START);
    // SAFETY: only `batch` is replaced, by one whose project goes before it commits.
    const racing = {
      ...db,
      batch: () => {
        const batch = db.batch();
        return {
          ...batch,
          commit: async () => {
            await deleteProject(db, ana, projectId);
            return batch.commit();
          },
        };
      },
    } as Firestore;
    await readPortfolio(racing, ana, at(START + DAY_MS));
    expect(left(values, projectId)).toEqual([]);
  });

  it("reaches only the project's own people, and tells them nothing it didn't before", async () => {
    const { db, projectId, only } = await started();
    await only(START);
    expect(await readPortfolio(db, personGrant("mallory"), at(START))).toEqual(
      [],
    );
    const brief = await readBrief(db, ana, projectId, at(START));
    expect(Object.keys(brief).sort()).toEqual(
      ["project", "recent", "seen", "sources", "state", "trend"].sort(),
    );
    expect(Object.keys(brief.state)).not.toContain("days");
  });
});

it("bumps FOLD_VERSION when what is kept of a project changes", () => {
  const source = (id: string, kind: RecordSource["kind"]): RecordSource => ({
    id,
    projectId: "p1",
    kind,
    key: `${kind}:${id}`,
    label: id,
    url: null,
    countsPublicly: kind !== "payments",
    attachedBy: { kind: "person", id: "ana" },
    attachedAt: at(START).toISOString(),
  });
  const kinds: readonly [RecordEvent["kind"], string, RecordEvent["data"]][] = [
    ["commit", "repo", null],
    ["note", "", null],
    ["focus", "", { paths: [] }],
    ["deploy", "repo", null],
    ["check", "site", { name: "home", result: "fail", simulated: false }],
    ["check", "", { name: "board", result: "pass", simulated: true }],
    ["measure", "", { name: "users", value: 4, unit: "", target: 9 }],
    ["order", "money", { amount: 20, currency: "USD", live: true }],
    ["project", "", null],
  ];
  const events = Array.from({ length: 27 }, (_, i): RecordEvent => {
    const [kind, sourceId, data] = kinds[i % kinds.length]!;
    const time = START - i * 7 * HOUR_MS;
    return {
      id: `e${i}`,
      projectId: "p1",
      kind,
      title: `Event ${i}`,
      body: null,
      at: at(time - (i % 3) * DAY_MS).toISOString(),
      recordedAt: at(time).toISOString(),
      actor: sourceId
        ? { kind: "source", sourceId, adapter: "github" }
        : claude.actor,
      holderId: null,
      sourceId: sourceId || null,
      url: null,
      data,
      contentHash: "0".repeat(64),
      supersedeKey: EVENT_KIND_RULES[kind].supersedes
        ? `${kind}|${i % 2}`
        : null,
      loopId: null,
      expiresAt:
        kind === "focus" ? at(time + 30 * MINUTE_MS).toISOString() : null,
      published: false,
    };
  });
  const sources = [
    source("repo", "repo"),
    source("site", "site"),
    source("money", "payments"),
  ];
  const digest = createHash("sha256")
    .update(
      JSON.stringify([
        foldFacts({ sources, events }),
        foldFacts({ sources: sources.slice(0, 1), events: events.slice(0, 4) }),
        foldFacts({ sources: [], events: [] }),
        listCardOf({ sources, recent: events, events }),
      ]),
    )
    .digest("hex")
    .slice(0, 16);
  expect(
    { version: FOLD_VERSION, digest },
    "What is kept changed: bump FOLD_VERSION in foldStore.ts, then put both here, or states kept before the deploy keep the old meaning",
  ).toEqual({ version: 13, digest: "4f69a2f06bbd956b" });
});
