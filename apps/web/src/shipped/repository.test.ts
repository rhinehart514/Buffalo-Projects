import type { Firestore } from "firebase-admin/firestore";
import { describe, expect, it } from "vitest";

import { listShips } from "./repository";

/** Records each query chain so the test can read the filters back. */
function recordingDatabase() {
  const queries: { name: string; calls: (string | number | boolean)[][] }[] =
    [];
  const implementation = {
    collection(name: string) {
      const record = { name, calls: [] as (string | number | boolean)[][] };
      queries.push(record);
      const query = {
        where(field: string, op: string, value: boolean) {
          record.calls.push(["where", field, op, value]);
          return query;
        },
        orderBy(field: string, direction: string) {
          record.calls.push(["orderBy", field, direction]);
          return query;
        },
        limit(count: number) {
          record.calls.push(["limit", count]);
          return query;
        },
        get: async () => ({ docs: [] }),
      };
      return query;
    },
  };
  // SAFETY: listShips uses only collection().where().orderBy().limit().get().
  return { database: implementation as Firestore, queries };
}

describe("listShips", () => {
  it("excludes hidden ships and replies before the window limit", async () => {
    const { database, queries } = recordingDatabase();

    await listShips(database);

    expect(queries.map((query) => query.name)).toEqual([
      "shipLog",
      "shipFeedback",
    ]);
    for (const query of queries) {
      expect(query.calls[0]).toEqual(["where", "hidden", "==", false]);
      expect(query.calls[1]).toEqual(["orderBy", "createdAt", "desc"]);
    }
    expect(queries[0]?.calls[2]).toEqual(["limit", 300]);
    expect(queries[1]?.calls[2]).toEqual(["limit", 1500]);
  });
});
