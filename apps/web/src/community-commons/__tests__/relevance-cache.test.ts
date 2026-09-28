import type * as SDK from "@typesafe-ai/sdk";
import type * as Ranking from "../jev-ranking";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  documents: new Map<string, Record<string, unknown>>(),
  rank: vi.fn(),
}));
vi.mock("@typesafe-ai/sdk", async (original) => ({
  ...(await original<typeof SDK>()),
  TypeSafeClient: class {
    systemOne = vi.fn();
  },
}));
vi.mock("@/services/firebaseAdmin", () => {
  type Ref = { path: string };
  const doc = (ref: Ref) => ({
    get: (key: string) => mocks.documents.get(ref.path)?.[key],
    data: () => mocks.documents.get(ref.path),
  });
  const tx = {
    getAll: (...refs: Ref[]) => Promise.resolve(refs.map(doc)),
    get: (ref: Ref) => Promise.resolve(doc(ref)),
    set: (ref: Ref, value: Record<string, unknown>) =>
      mocks.documents.set(ref.path, value),
    delete: (ref: Ref) => mocks.documents.delete(ref.path),
  };
  return {
    adminDb: {
      collection: (name: string) => ({
        doc: (id: string) => ({ path: `${name}/${id}` }),
      }),
      runTransaction: <T>(fn: (transaction: typeof tx) => Promise<T>) => fn(tx),
    },
  };
});
vi.mock("../jev-ranking", async (original) => ({
  ...(await original<typeof Ranking>()),
  rankCandidates: mocks.rank,
}));
import { relevantPeople } from "../relevance";
import type { IndexedPerson, Manifest } from "../types";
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
const manifest = {
  version: "test",
  createdAt: "2026-01-01",
  counts: { profiles: 1 },
  collectors: { researchers: 1 },
} as Manifest;
describe("shared JEV cache and spending limits", () => {
  afterEach(() => vi.unstubAllEnvs());
  beforeEach(() => {
    mocks.documents.clear();
    mocks.rank.mockReset();
    vi.stubEnv("TYPESAFE_API_KEY", "test-only-key");
    mocks.rank.mockResolvedValue([
      { id: "a", relevance: "strong", confidence: 0.9, field: "expertise" },
    ]);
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
    expect(mocks.rank).toHaveBeenCalledTimes(1);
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
    expect(mocks.rank).toHaveBeenCalledTimes(2);
  });
  it("denies an uncached model call at the shared budget boundary", async () => {
    mocks.documents.set("communityCommonsSearchLimits/global", {
      window: Math.floor(Date.now() / 3_600_000),
      count: 100,
    });
    await expect(
      relevantPeople(index, manifest, "robotics", "", 1, "session"),
    ).rejects.toMatchObject({ status: 429 });
    expect(mocks.rank).not.toHaveBeenCalled();
  });
  it("clears a failed lease and never reports keyword results as JEV output", async () => {
    mocks.rank.mockRejectedValue(new Error("provider unavailable"));
    await expect(
      relevantPeople(index, manifest, "robotics", "", 1, "session"),
    ).rejects.toMatchObject({ status: 503 });
    expect(
      [...mocks.documents.keys()].some((key) =>
        key.startsWith("communityCommonsSearches/"),
      ),
    ).toBe(false);
  });
});
