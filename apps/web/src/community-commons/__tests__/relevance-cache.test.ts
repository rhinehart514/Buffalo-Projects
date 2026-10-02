import type { DocumentData, Firestore } from "firebase-admin/firestore";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createRelevanceSearch, type RankPeople } from "../relevance";
import type { IndexedPerson, Manifest } from "../types";

interface Ref {
  path: string;
}

function fakeFirestore() {
  const documents = new Map<string, DocumentData>();
  const snapshot = (ref: Ref) => ({
    get: (key: string) => documents.get(ref.path)?.[key],
    data: () => documents.get(ref.path),
  });
  const transaction = {
    getAll: async (...refs: Ref[]) => refs.map(snapshot),
    get: async (ref: Ref) => snapshot(ref),
    set: (ref: Ref, value: DocumentData) => documents.set(ref.path, value),
    delete: (ref: Ref) => documents.delete(ref.path),
  };
  const implementation = {
    collection: (name: string) => ({
      doc: (id: string) => ({ path: `${name}/${id}` }),
    }),
    runTransaction: async <T>(
      run: (tx: typeof transaction) => Promise<T>,
    ): Promise<T> => run(transaction),
  };
  // SAFETY: The relevance cache uses only collection().doc() references and
  // runTransaction with getAll/get/set/delete, all implemented above.
  return { database: implementation as Firestore, documents };
}

const index: IndexedPerson[] = [
  {
    id: "a",
    name: "Example",
    collector: "researchers",
    organization: "",
    role: "",
    location: "",
    regional_tie: "",
    evidence_date: "",
    observed_at: "",
    claimCount: 0,
    searchFields: { expertise: "robotics" },
  },
];
const manifest: Manifest = {
  schemaVersion: 1,
  version: "test",
  createdAt: "2026-01-01",
  counts: { profiles: 1 },
  collectors: { researchers: 1 },
  files: {},
};

describe("shared JEV cache and spending limits", () => {
  let documents: ReturnType<typeof fakeFirestore>["documents"];
  let rank: ReturnType<typeof vi.fn<RankPeople>>;
  let relevantPeople: ReturnType<typeof createRelevanceSearch>;
  beforeEach(() => {
    const firestore = fakeFirestore();
    documents = firestore.documents;
    rank = vi
      .fn<RankPeople>()
      .mockResolvedValue([
        { id: "a", relevance: "strong", confidence: 0.9, field: "expertise" },
      ]);
    relevantPeople = createRelevanceSearch(firestore.database, rank);
  });
  it("reuses the same snapshot assessment without another model call", async () => {
    expect(
      (await relevantPeople(index, manifest, "robotics", "", 1, "session"))
        .ranking?.cached,
    ).toBe(false);
    expect(
      (await relevantPeople(index, manifest, "robotics", "", 1, "session"))
        .ranking?.cached,
    ).toBe(true);
    expect(rank).toHaveBeenCalledTimes(1);
  });
  it("does not reuse results from an older snapshot", async () => {
    await relevantPeople(index, manifest, "robotics", "", 1, "session");
    await relevantPeople(
      index,
      { ...manifest, version: "new" },
      "robotics",
      "",
      1,
      "session",
    );
    expect(rank).toHaveBeenCalledTimes(2);
  });
  it("denies an uncached model call at the shared budget boundary", async () => {
    documents.set("communityCommonsSearchLimits/global", {
      window: Math.floor(Date.now() / 3_600_000),
      count: 100,
    });
    await expect(
      relevantPeople(index, manifest, "robotics", "", 1, "session"),
    ).rejects.toMatchObject({ status: 429 });
    expect(rank).not.toHaveBeenCalled();
  });
  it("clears a failed lease and never reports keyword results as JEV output", async () => {
    rank.mockRejectedValue(new Error("provider unavailable"));
    await expect(
      relevantPeople(index, manifest, "robotics", "", 1, "session"),
    ).rejects.toMatchObject({ status: 503 });
    expect(
      [...documents.keys()].some((key) =>
        key.startsWith("communityCommonsSearches/"),
      ),
    ).toBe(false);
  });
});
