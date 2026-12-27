// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { nextStepMutationSchema, savedKind } from "./contracts";
import { openingSavedAs } from "./openingSaves";
import { onMap, savedIdOf } from "./savedId";
import { savedSources } from "./savedNow";
import { loadNextSteps, mutateNextSteps } from "./service";

import { deleteAccountData } from "@/account/deletion";
import type { JobsSnapshot } from "@/jobs/organizationRecord";
import type { ListingReads } from "@/listings/kept";
import {
  OPENING_KINDS,
  type OpeningKind,
  type Standing,
} from "@/openings/contracts";
import * as registry from "@/openings/registry";
import * as sources from "@/openings/sources";
import {
  installAdminDb,
  restoreAdminNetworkFixture,
} from "@/test/adminNetworkFixture";
import { createFirestoreFixture } from "@/test/firestoreFixture";
import { savedChange } from "@/week/service";
import { accountLine, deviceLine } from "@/saved/lines";

const NOW = new Date("2026-12-26T12:00:00Z");
let fixture = createFirestoreFixture();
/** What the sources list now, by key. */
let listed = new Map<string, Standing>();

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
  fixture = createFirestoreFixture();
  listed = new Map();
  installAdminDb(fixture.db);
  vi.spyOn(registry, "openingsByKey").mockImplementation(
    (keys) =>
      new Map(
        keys.flatMap((key) => {
          const each = listed.get(key);
          return each ? [[key, each] as const] : [];
        }),
      ),
  );
  vi.spyOn(sources, "readOpeningSources").mockResolvedValue({
    events: [],
    bids: [],
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  restoreAdminNetworkFixture();
});

const published: ListingReads = {
  // SAFETY: an opening is never looked up in the jobs record.
  jobs: {} as JobsSnapshot,
  events: { events: [], closed: new Map() } as ListingReads["events"],
};

function list(kind: OpeningKind, over: Partial<Standing> = {}): Standing {
  const each: Standing = {
    key: `${kind}:Ab_1-x`,
    kind,
    title: "Fall market",
    organization: "Fall market",
    url: null,
    sourceUrl: "https://example.org/vendors",
    facts: ["Taking new makers"],
    closesOn: "2027-01-31",
    checkedAt: "2026-12-26",
    status: "open",
    mark: "one",
    ...over,
  };
  listed.set(each.key, each);
  return each;
}

const save = (id: string) =>
  mutateNextSteps("ana", nextStepMutationSchema.parse({ action: "save", id }));
const saved = async () =>
  (await loadNextSteps("ana", published, new Date())).items;

it("saves every kind but a past purchase, with nothing to add for a new one", async () => {
  // Events and funding keep the id their own page saves under.
  const pageIds: Partial<Record<OpeningKind, string | null>> = {
    event: savedIdOf("/events/fair"),
    money: savedIdOf("/funding/fair"),
  };
  for (const kind of OPENING_KINDS) {
    if (kind === "buyer") {
      expect(openingSavedAs("buyer:abc")).toBeNull();
      continue;
    }
    if (kind in pageIds) {
      expect(openingSavedAs(`${kind}:abc`), kind).toBeNull();
      expect(pageIds[kind], kind).toMatch(/^(?:event|funding):fair$/u);
      continue;
    }
    const { key } = list(kind);
    expect(savedKind.options, kind).toContain(kind);
    expect(onMap(key), kind).toBe(false);
    expect((await savedSources([key], NOW)).get(key)?.now, kind).toMatchObject({
      kind,
      date: "2027-01-31",
      path: "https://example.org/vendors",
    });
    await save(key);
    expect(
      (await saved()).find(({ id }) => id === key),
      kind,
    ).toMatchObject({ kind, changed: [], watched: { mark: "one" } });
  }
});

it("says plainly what changed since it was saved", async () => {
  const opening = list("place", { status: "later", opensOn: "2027-01-05" });
  await save(opening.key);
  const after = async (over: Partial<Standing>) => {
    list("place", { status: "later", opensOn: "2027-01-05", ...over });
    return (await saved())[0]?.changed;
  };
  expect(await after({ status: "open" })).toEqual(["open now"]);
  expect(await after({ closesOn: "2027-01-15" })).toEqual([
    "deadline moved sooner",
  ]);
  expect(await after({ closesOn: "2027-03-01" })).toEqual([
    "deadline moved later",
  ]);
  expect(await after({ mark: "two" })).toEqual(["new dates"]);
  vi.setSystemTime(new Date("2027-02-02T12:00:00Z"));
  expect(await after({ closesOn: null, status: "ask" })).toEqual(["closed"]);
});

it("says a saved one is off the list, and closed once its day passes", async () => {
  await save(list("place").key);
  listed.clear();
  const [off] = await saved();
  expect(off).toMatchObject({
    changed: ["closed or no longer listed"],
    missing: { state: "closed" },
  });
  // The week's news says which.
  expect(savedChange(off!)).toMatchObject({
    change: "gone",
    changed: ["closed or no longer listed"],
  });
  expect(accountLine(off!, "2026-12-26")).toMatchObject({
    news: "Closed or no longer listed",
    facts: "Places to sell",
  });
  vi.setSystemTime(new Date("2027-02-02T12:00:00Z"));
  const [over] = await saved();
  expect(over?.changed).toEqual(["closed"]);
  expect(accountLine(over!, "2027-02-02").news).toBe("Closed");
});

it("says we couldn’t check, never gone, when a source doesn’t answer", async () => {
  await save(list("bid").key);
  listed.clear();
  // Every source answered, and it isn't listed: any kind says so, a new one too.
  expect((await saved())[0]).toMatchObject({
    changed: ["closed or no longer listed"],
    missing: { state: "closed" },
  });
  vi.mocked(sources.readOpeningSources).mockResolvedValue({
    events: [],
    unanswered: ["bid"],
  });
  vi.setSystemTime(new Date("2027-02-02T12:00:00Z"));
  const [item] = await saved();
  expect(item).toMatchObject({ missing: { state: "unchecked" } });
  expect(accountLine(item!, "2027-02-02")).toMatchObject({
    state: "unchecked",
    news: "We can’t check this right now",
  });
  // Nor does a save or an import call it gone.
  expect(await save("bid:other")).toMatchObject({ status: 503 });
  expect(
    await mutateNextSteps("ana", {
      action: "import-saves",
      ids: ["bid:other"],
    }),
  ).toMatchObject({ body: { imported: [], unavailable: [] } });
  expect(deviceLine("bid:other", "Fence", null, "2027-02-02")?.news).toBe(
    "We can’t check this right now",
  );
});

it("still reads a save kept under an id from before", () => {
  for (const id of ["event:night-market", "funding:luminate", "tuesdays"]) {
    expect(
      nextStepMutationSchema.safeParse({ action: "remove", id }).success,
    ).toBe(true);
    expect(openingSavedAs(id)).toBeNull();
  }
});

it("removes these saves with the account", async () => {
  await save(list("place").key);
  const path = "builders/ana/savedOpportunities/place:Ab_1-x";
  expect(fixture.values.has(path)).toBe(true);
  // Deletion walks everything under the person's record, which the fixture
  // only needs to be able to list.
  const under = (root: string) => [
    ...new Set(
      [...fixture.values.keys()]
        .filter((each) => each.startsWith(`${root}/`))
        .map((each) => each.slice(root.length + 1).split("/")[0]!),
    ),
  ];
  const walkable = (ref: { path: string }) => ({
    ...ref,
    listCollections: async () =>
      under(ref.path).map((name) => ({
        listDocuments: async () =>
          under(`${ref.path}/${name}`).map((id) =>
            walkable(fixture.db.doc(`${ref.path}/${name}/${id}`)),
          ),
      })),
  });
  installAdminDb({
    collection: (name: string) => {
      const found = fixture.db.collection(name);
      return { ...found, doc: (id: string) => walkable(found.doc(id)) };
    },
    collectionGroup: fixture.db.collectionGroup,
    runTransaction: fixture.db.runTransaction,
    getAll: fixture.db.getAll,
    batch: fixture.db.batch,
  });
  await deleteAccountData("ana", "ana", async () => []);
  expect(fixture.values.has(path)).toBe(false);
});

it("never says a place dropped words it never said", async () => {
  await save(list("place", { status: "later", closesOn: null }).key);
  // What it said about next season ran out.
  list("place", { status: "ask", closesOn: null, mark: "two" });
  expect((await saved())[0]?.changed).toEqual(["ask them when it opens"]);
});

it("says the day has come, not that the page took it down", async () => {
  const waiting = { status: "later", closesOn: null } as const;
  await save(list("place", { ...waiting, opensOn: "2027-01-05" }).key);
  list("place", { status: "ask", closesOn: null, mark: "two" });
  vi.setSystemTime(new Date("2027-01-05T12:00:00Z"));
  expect((await saved())[0]?.changed).toEqual([
    "opening day is here, ask them",
  ]);
});

it("never calls a place closed while it says it’s open", async () => {
  await save(list("place", { closesOn: "2027-01-05" }).key);
  list("place", { closesOn: null, mark: "two" });
  vi.setSystemTime(new Date("2027-02-05T12:00:00Z"));
  const [item] = await saved();
  expect(item?.changed).toEqual(["no deadline now"]);
  expect(accountLine(item!, "2027-02-05")).toMatchObject({
    state: "open",
    news: "No deadline now",
  });
});

it("keeps the page of one that is listed but not open", async () => {
  await save(list("place").key);
  list("place", { status: "later", closesOn: null, mark: "two" });
  expect((await saved())[0]).toMatchObject({
    changed: ["not open now", "deadline taken down"],
    now: { path: "https://example.org/vendors" },
  });
});

it("never calls one gone because a second read answered", async () => {
  await save(list("bid").key);
  listed = new Map();
  vi.spyOn(sources, "readOpeningSources")
    .mockResolvedValueOnce({ events: [], bids: [], unanswered: ["bid"] })
    .mockResolvedValue({ events: [], bids: [] });
  expect((await saved())[0]).toMatchObject({
    changed: [],
    missing: { state: "unchecked" },
  });
});
