// oxlint-disable anti-slop/no-module-mocking -- isolate the Firestore query boundary.
import { beforeEach, describe, expect, it, vi } from "vitest";

const { queries, collection } = vi.hoisted(() => {
  const queries: { name: string; calls: unknown[][] }[] = [];
  const collection = vi.fn((name: string) => {
    const record = { name, calls: [] as unknown[][] };
    queries.push(record);
    const query = {
      where: (...args: unknown[]) => {
        record.calls.push(["where", ...args]);
        return query;
      },
      orderBy: (...args: unknown[]) => {
        record.calls.push(["orderBy", ...args]);
        return query;
      },
      limit: (...args: unknown[]) => {
        record.calls.push(["limit", ...args]);
        return query;
      },
      get: async () => ({ docs: [] }),
    };
    return query;
  });
  return { queries, collection };
});

vi.mock("server-only", () => ({}));
vi.mock("@/services/firebaseAdmin", () => ({ adminDb: { collection } }));

import { listShips } from "./repository";

describe("listShips", () => {
  beforeEach(() => {
    queries.length = 0;
  });

  it("excludes hidden ships and replies before the window limit", async () => {
    await listShips();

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
