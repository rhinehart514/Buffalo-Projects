import { afterEach, describe, expect, it, vi } from "vitest";

import { listShips } from "./repository";

import { createFirestoreFixture } from "@/test/firestoreFixture";

function fixture() {
  const store = createFirestoreFixture();
  store.seed("shipLog/visible", {
    what: "A working export",
    week: "2026-11-10",
    createdAt: "2026-11-05T12:00:00Z",
    hidden: false,
  });
  store.seed("shipLog/hidden", {
    what: "Withdrawn work",
    week: "2026-11-10",
    createdAt: "2026-11-05T13:00:00Z",
    hidden: true,
  });
  store.seed("shipLog/malformed", { hidden: false });
  for (const [id, shipId, hidden, createdAt] of [
    ["later", "visible", false, "2026-11-05T15:00:00Z"],
    ["earlier", "visible", false, "2026-11-05T14:00:00Z"],
    ["withdrawn", "visible", true, "2026-11-05T16:00:00Z"],
    ["orphan", "missing", false, "2026-11-05T17:00:00Z"],
    ["private-ship", "hidden", false, "2026-11-05T18:00:00Z"],
  ] as const) {
    store.seed(`shipFeedback/${id}`, {
      shipId,
      text: id,
      createdAt,
      hidden,
    });
  }
  store.seed("shipFeedback/malformed", { hidden: false });
  return store;
}

/** Let real in-memory queries run, except for a missing composite index. */
function failFilteredQueries(store: ReturnType<typeof fixture>, error: Error) {
  const collection = store.db.collection.bind(store.db);
  vi.spyOn(store.db, "collection").mockImplementation((path) => {
    const reference = collection(path);
    const orderBy = reference.orderBy.bind(reference);
    vi.spyOn(reference, "orderBy").mockImplementation((...args) => {
      const query = orderBy(...args);
      vi.spyOn(query, "where").mockImplementation(() => {
        throw error;
      });
      return query;
    });
    return reference;
  });
}

afterEach(() => vi.restoreAllMocks());

describe("listShips", () => {
  it("returns only visible valid ships and their visible replies, oldest reply first", async () => {
    const store = fixture();
    const ships = await listShips(store.db);
    expect(ships).toEqual([
      {
        id: "visible",
        what: "A working export",
        ask: null,
        name: null,
        link: null,
        week: "2026-11-10",
        createdAt: "2026-11-05T12:00:00Z",
        feedback: [
          {
            id: "earlier",
            shipId: "visible",
            text: "earlier",
            name: null,
            createdAt: "2026-11-05T14:00:00Z",
          },
          {
            id: "later",
            shipId: "visible",
            text: "later",
            name: null,
            createdAt: "2026-11-05T15:00:00Z",
          },
        ],
      },
    ]);
  });

  it("filters hidden ships before applying the public window so spam cannot displace visible work", async () => {
    const store = fixture();
    for (let index = 0; index < 301; index++) {
      store.seed(`shipLog/spam-${index}`, {
        what: "Hidden spam",
        week: "2026-11-10",
        createdAt: "2026-11-05T19:00:00Z",
        hidden: true,
      });
    }
    expect((await listShips(store.db)).map(({ id }) => id)).toEqual([
      "visible",
    ]);
  });

  it("keeps public data available while indexes build and still removes hidden records", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const store = fixture();
    const expected = await listShips(store.db);
    failFilteredQueries(
      store,
      Object.assign(new Error("index building"), { code: 9 }),
    );
    expect(await listShips(store.db)).toEqual(expected);
  });

  it("propagates database failures instead of treating them as a missing index", async () => {
    const store = fixture();
    failFilteredQueries(
      store,
      Object.assign(new Error("permission denied"), { code: 7 }),
    );
    await expect(listShips(store.db)).rejects.toThrow("permission denied");
  });
});
