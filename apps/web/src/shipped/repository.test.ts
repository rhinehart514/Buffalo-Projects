import type { Firestore } from "firebase-admin/firestore";
import { afterEach, describe, expect, it, vi } from "vitest";

import { listShips } from "./repository";

type Call = (string | number | boolean)[];

/**
 * Records each query chain so the test can read the filters back. Queries are
 * immutable like Firestore's: every builder call returns a new query.
 */
function recordingDatabase(options: { indexMissing?: boolean } = {}) {
  const gets: { name: string; calls: Call[] }[] = [];
  function query(name: string, calls: Call[]) {
    return {
      where(field: string, op: string, value: boolean) {
        return query(name, [...calls, ["where", field, op, value]]);
      },
      orderBy(field: string, direction: string) {
        return query(name, [...calls, ["orderBy", field, direction]]);
      },
      limit(count: number) {
        return query(name, [...calls, ["limit", count]]);
      },
      get: async () => {
        gets.push({ name, calls });
        const filtered = calls.some((call) => call[0] === "where");
        if (options.indexMissing && filtered) {
          throw Object.assign(new Error("FAILED_PRECONDITION: index"), {
            code: 9,
          });
        }
        return { docs: [] };
      },
    };
  }
  const implementation = {
    collection: (name: string) => query(name, []),
  };
  // SAFETY: listShips uses only collection().where().orderBy().limit().get().
  return { database: implementation as Firestore, gets };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("listShips", () => {
  it("excludes hidden ships and replies before the window limit", async () => {
    const { database, gets } = recordingDatabase();

    await listShips(database);

    expect(gets.map((get) => get.name)).toEqual(["shipLog", "shipFeedback"]);
    for (const get of gets) {
      expect(get.calls).toContainEqual(["where", "hidden", "==", false]);
      expect(get.calls).toContainEqual(["orderBy", "createdAt", "desc"]);
    }
    expect(gets[0]?.calls).toContainEqual(["limit", 300]);
    expect(gets[1]?.calls).toContainEqual(["limit", 1500]);
  });

  it("falls back to the unfiltered window while the index is missing", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { database, gets } = recordingDatabase({ indexMissing: true });

    await expect(listShips(database)).resolves.toEqual([]);

    const fallbacks = gets.filter(
      (get) => !get.calls.some((call) => call[0] === "where"),
    );
    expect(fallbacks.map((get) => get.name).sort()).toEqual([
      "shipFeedback",
      "shipLog",
    ]);
  });
});

describe("listShips authors", () => {
  const stored = {
    what: "a thing",
    week: "2026-10-20",
    createdAt: "2026-10-16T20:00:00.000Z",
    hidden: false,
  };

  function shipDatabase(builders: ReadonlyMap<string, object>) {
    const docs = [
      {
        id: "owned",
        data: () => ({
          ...stored,
          name: "Ada",
          ownerId: "uid-1",
          authorHandle: "ada",
          authorName: "Ada",
        }),
      },
      { id: "anon", data: () => ({ ...stored, name: "typed" }) },
    ];
    const query = (name: string) => {
      const chain = {
        where: () => chain,
        orderBy: () => chain,
        limit: () => chain,
        get: async () => ({ docs: name === "shipLog" ? docs : [] }),
        doc: (id: string) => ({ id }),
      };
      return chain;
    };
    const getAll = vi.fn(async (...refs: { id: string }[]) =>
      refs.map(({ id }) => ({
        id,
        exists: builders.has(id),
        data: () => builders.get(id),
      })),
    );
    const implementation = { collection: query, getAll };
    // SAFETY: listShips uses collection().where().orderBy().limit().get()
    // and getAll() on builder refs; nothing else.
    return implementation as Firestore;
  }

  const builder = (privacy: string) => ({
    uid: "uid-1",
    handle: "ada",
    name: "Ada",
    email: "ada@example.test",
    track: "builder",
    role: "builder",
    mode: "solo",
    tags: [],
    privacy,
    createdAt: new Date("2026-10-01T00:00:00Z"),
    lastActiveAt: new Date("2026-10-01T00:00:00Z"),
  });

  it("drops the author once their profile is no longer public", async () => {
    const ships = await listShips(
      shipDatabase(new Map([["uid-1", builder("private")]])),
    );
    expect(ships.find((ship) => ship.id === "owned")).toMatchObject({
      author: null,
      name: null,
    });
    expect(ships.find((ship) => ship.id === "anon")).toMatchObject({
      name: "typed",
    });
  });

  it("keeps the author while their profile is public", async () => {
    const ships = await listShips(
      shipDatabase(new Map([["uid-1", builder("public")]])),
    );
    expect(ships.find((ship) => ship.id === "owned")).toMatchObject({
      author: { handle: "ada", name: "Ada" },
    });
  });
});
