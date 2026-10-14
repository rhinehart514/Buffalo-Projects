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
  return { database: implementation as unknown as Firestore, gets };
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
