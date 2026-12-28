// @vitest-environment node
import type { DocumentReference } from "firebase-admin/firestore";
import { describe, expect, it } from "vitest";

import { empty } from "./model/engine";
import { readMine, savedThings, saveMine } from "./saved";
import { SAVED_MOST, savedStateSchema } from "./savedContract";

import { deleteAccountData } from "@/account/deletion";
import { accountDeletionPreview } from "@/account/deletionPreview";
import {
  createProject,
  deleteProject,
  personGrant,
} from "@/projectRecord/store";
import {
  installAdminDb,
  restoreAdminNetworkFixture,
} from "@/test/adminNetworkFixture";
import { createFirestoreFixture } from "@/test/firestoreFixture";

const NOW = new Date("2026-12-18T15:00:00Z");
const PATH = "builders/ana/whole/state";
const ana = personGrant("ana");

function setup() {
  const fixture = createFirestoreFixture();
  fixture.seed("builders/ana", { status: "active" });
  fixture.seed("builders/bo", { status: "active" });
  return fixture;
}
const saying = (words: string) =>
  savedStateSchema.parse({ ...empty(), me: { "=note": words } });

describe("what a person kept", () => {
  it("reads back to them alone", async () => {
    const { db } = setup();
    expect(await readMine(db, ana)).toEqual({
      state: null,
      revision: 0,
      projects: [],
    });
    expect(
      await saveMine(db, "ana", { from: 0, state: saying("hi") }, NOW),
    ).toEqual({ revision: 1 });
    expect(await readMine(db, ana)).toMatchObject({
      state: saying("hi"),
      revision: 1,
    });
    expect(await readMine(db, personGrant("bo"))).toMatchObject({
      state: null,
      revision: 0,
    });
  });

  it("reaches their own agent in words, and nobody else's", async () => {
    const { db } = setup();
    const things = [
      {
        id: "t1",
        said: "a soil sensor for tomato farms",
        name: "Soil sensor",
        icon: "Cpu",
        track: "make",
        kin: "device",
        have: ["bench"],
        made: "2026-12-18",
      },
    ];
    await saveMine(
      db,
      "ana",
      {
        from: 0,
        state: savedStateSchema.parse({
          ...empty(),
          things,
          stuck: { t1: "finding a farm to try it" },
          out: {
            "t1/ask": {
              st: "sent",
              at: "2026-12-17",
              title: "Can we try it?",
              org: "A farm",
            },
            "t11/ask": { st: "yes", at: "x", title: "Not this one", org: "B" },
          },
        }),
      },
      NOW,
    );
    expect(await savedThings(db, "ana")).toEqual([
      {
        id: "t1",
        said: "a soil sensor for tomato farms",
        name: "Soil sensor",
        for: "make",
        have: ["It works on the bench"],
        projectId: null,
        stuck: "finding a farm to try it",
        sent: [
          {
            what: "Can we try it?",
            to: "A farm",
            on: "2026-12-17",
            state: "sent, no answer yet",
          },
        ],
      },
    ]);
    expect(await savedThings(db, "bo")).toEqual([]);
  });

  it("refuses an older window's save and keeps the newer one", async () => {
    const { db } = setup();
    await saveMine(db, "ana", { from: 0, state: saying("first") }, NOW);
    await saveMine(db, "ana", { from: 1, state: saying("second") }, NOW);
    await expect(
      saveMine(db, "ana", { from: 1, state: saying("older") }, NOW),
    ).rejects.toMatchObject({ code: "conflict" });
    expect(await readMine(db, ana)).toMatchObject({
      state: saying("second"),
      revision: 2,
    });
  });

  it("refuses more than one document should hold, counted in bytes", async () => {
    const { db } = setup();
    const state = saying("x");
    state.me = Object.fromEntries(
      Array.from({ length: 30 }, (_, i) => [`=${i}`, "é".repeat(4_000)]),
    );
    expect(JSON.stringify(state).length).toBeLessThan(SAVED_MOST);
    state.me["=31"] = "é".repeat(4_000);
    state.me["=32"] = "é".repeat(4_000);
    await expect(
      saveMine(db, "ana", { from: 0, state }, NOW),
    ).rejects.toMatchObject({ code: "invalid" });
  });

  it.each([
    ["not JSON", { json: "{", revision: 3 }],
    ["another shape", { json: '{"things":1}', revision: 3 }],
  ])("says a list it can't read failed: %s", async (_, stored) => {
    const { db, seed } = setup();
    seed(PATH, stored);
    await expect(readMine(db, ana)).rejects.toThrow("can’t be read");
  });

  it("never writes over a document it can't read", async () => {
    const { db, seed } = setup();
    seed(PATH, { text: "from another version" });
    await expect(readMine(db, ana)).rejects.toThrow("can’t be read");
    await expect(
      saveMine(db, "ana", { from: 0, state: saying("new") }, NOW),
    ).rejects.toThrow("can’t be read");
  });

  it("saves nothing for an account that is closing or gone", async () => {
    const { db, seed } = setup();
    seed("builders/ana", { status: "deleting" });
    const save = (uid: string) =>
      saveMine(db, uid, { from: 0, state: saying("late") }, NOW);
    await expect(save("ana")).rejects.toMatchObject({ code: "forbidden" });
    await expect(save("nobody")).rejects.toMatchObject({ code: "forbidden" });
    expect((await db.doc(PATH).get()).exists).toBe(false);
  });

  it("is counted by the account's deletion preview", async () => {
    const { db } = setup();
    expect((await accountDeletionPreview(db, "ana")).savedItems).toBe(0);
    await saveMine(db, "ana", { from: 0, state: saying("hi") }, NOW);
    expect((await accountDeletionPreview(db, "ana")).savedItems).toBe(1);
    expect((await accountDeletionPreview(db, "bo")).savedItems).toBe(0);
  });
});

it("goes with the account when it is deleted", async () => {
  const { db, values, seed } = setup();
  await saveMine(db, "ana", { from: 0, state: saying("hi") }, NOW);
  await saveMine(db, "bo", { from: 0, state: saying("bo's") }, NOW);
  seed("builders/ana", { status: "deleting" });
  // The fixture lists no subcollections, so this walks what it holds.
  const walkable = (ref: DocumentReference): DocumentReference =>
    Object.assign(ref, {
      listCollections: async () =>
        [
          ...new Set(
            [...values.keys()]
              .filter((path) => path.startsWith(`${ref.path}/`))
              .map((path) => path.slice(ref.path.length + 1).split("/")[0]!),
          ),
        ].map((name) => ({
          listDocuments: async () =>
            [...values.keys()]
              .filter((path) => path.startsWith(`${ref.path}/${name}/`))
              .map((path) => walkable(db.doc(path))),
        })),
    });
  installAdminDb({
    collection: (name: string) => {
      const found = db.collection(name);
      return { ...found, doc: (id: string) => walkable(found.doc(id)) };
    },
    collectionGroup: db.collectionGroup,
    runTransaction: db.runTransaction,
    getAll: db.getAll,
    batch: db.batch,
  });
  await deleteAccountData("ana", "ana", async () => []);
  restoreAdminNetworkFixture();
  expect(values.has(PATH)).toBe(false);
  expect(values.has("builders/bo/whole/state")).toBe(true);
});

describe("the projects beside it", () => {
  it("come with their repository and what its tools saw, and no one else's", async () => {
    const { db } = setup();
    const make = (uid: string, name: string) =>
      createProject(
        db,
        personGrant(uid),
        { name, line: "Kilns", status: "active" },
        NOW,
      );
    const glaze = await make("ana", "Glaze");
    await make("bo", "Secret");
    const { projects } = await readMine(db, ana);
    expect(projects).toEqual([
      {
        id: glaze.id,
        name: "Glaze",
        line: "Kilns",
        active: true,
        revision: 1,
        repo: null,
        seen: [],
      },
    ]);
    await deleteProject(db, ana, glaze.id);
    expect((await readMine(db, ana)).projects).toEqual([]);
  });

  it("show what a connected tool saw, never what somebody typed", async () => {
    const { db, seed } = setup();
    const { id } = await createProject(
      db,
      ana,
      { name: "Glaze", line: "", status: "active" },
      NOW,
    );
    const at = NOW.toISOString();
    seed(`projectRecords/${id}/recordSources/s1`, {
      id: "s1",
      projectId: id,
      kind: "repo",
      key: "repo:github.com/example/glaze",
      label: "example/glaze",
      url: "https://github.com/example/glaze",
      countsPublicly: true,
      attachedBy: { kind: "person", id: "ana" },
      attachedAt: at,
    });
    const event = {
      projectId: id,
      body: null,
      at: "2026-12-18T02:00:00.000Z",
      recordedAt: at,
      actor: { kind: "source", sourceId: "s1", adapter: "github" },
      holderId: null,
      sourceId: "s1",
      url: "https://github.com/example/glaze/commit/1",
      data: null,
      contentHash: "a".repeat(64),
      supersedeKey: null,
      loopId: null,
      expiresAt: null,
      published: false,
    };
    const say = <T>(eventId: string, more: T) =>
      seed(`projectRecords/${id}/recordEvents/${eventId}`, {
        ...event,
        id: eventId,
        ...more,
      });
    say("e1", { kind: "commit", title: "Add booking" });
    say("e2", { kind: "note", title: "I think it works" });
    say("e3", { kind: "release", title: "No address", url: null });
    say("e4", {
      kind: "release",
      title: "I shipped it",
      actor: { kind: "person", id: "ana" },
      sourceId: null,
    });
    const [glaze] = (await readMine(db, ana)).projects;
    expect(glaze?.repo).toBe("https://github.com/example/glaze");
    // 2:00 UTC is still the evening before in Buffalo.
    expect(glaze?.seen).toEqual([
      {
        id: "e1",
        at: "2026-12-17",
        kind: "push",
        what: "Add booking",
        raw: "Add booking",
        url: "https://github.com/example/glaze/commit/1",
      },
    ]);
  });
});
