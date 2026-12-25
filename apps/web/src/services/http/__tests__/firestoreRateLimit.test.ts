import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { checkFirestoreRateLimit } from "@/services/http/firestoreRateLimit";
import { adminDb } from "@/services/firebaseAdmin";
import { createFirestoreFixture } from "@/test/firestoreFixture";

let fixture: ReturnType<typeof createFirestoreFixture>;

beforeEach(() => {
  fixture = createFirestoreFixture();
  for (const method of ["collection", "runTransaction"] as const) {
    Object.defineProperty(adminDb, method, {
      configurable: true,
      value: fixture.db[method],
    });
  }
  vi.stubEnv("FIREBASE_SERVICE_ACCOUNT_BASE64", "");
  vi.stubEnv("COHORT_INTEREST_ID_SECRET", "test-only-identifier-secret");
  vi.spyOn(Date, "now").mockReturnValue(100_000);
});
afterEach(() => {
  Reflect.deleteProperty(adminDb, "collection");
  Reflect.deleteProperty(adminDb, "runTransaction");
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe("Firestore public request budget", () => {
  it("expires individual requests without allowing a window-boundary burst", async () => {
    const request = () =>
      checkFirestoreRateLimit("signup", "ip:203.0.113.1", 2, 60);
    expect((await request()).allowed).toBe(true);
    vi.mocked(Date.now).mockReturnValue(130_000);
    expect((await request()).allowed).toBe(true);
    expect(await request()).toMatchObject({
      allowed: false,
      remaining: 0,
      retryAfterSeconds: 30,
    });
    vi.mocked(Date.now).mockReturnValue(160_000);
    expect((await request()).allowed).toBe(true);
    expect((await request()).allowed).toBe(false);
    const records = await fixture.db.collection("requestLimits").get();
    expect(records.docs).toHaveLength(1);
    expect(records.docs[0]?.id).toMatch(/^[a-f0-9]{64}$/);
    expect(records.docs[0]?.data()["requests"]).toEqual([130_000, 160_000]);
    expect(JSON.stringify([...fixture.values])).not.toContain("203.0.113.1");
  });

  it("keeps scopes and callers independent", async () => {
    const pairs = [
      ["signup", "one"],
      ["signup", "two"],
      ["search", "one"],
    ] as const;
    for (const [scope, identifier] of pairs) {
      expect(
        (await checkFirestoreRateLimit(scope, identifier, 1, 60)).allowed,
      ).toBe(true);
      expect(
        (await checkFirestoreRateLimit(scope, identifier, 1, 60)).allowed,
      ).toBe(false);
    }
    expect(fixture.values.size).toBe(3);
  });

  it("rejects missing identifier secrets and backend failures", async () => {
    vi.stubEnv("COHORT_INTEREST_ID_SECRET", "");
    await expect(
      checkFirestoreRateLimit("signup", "one", 1, 60),
    ).rejects.toThrow("secret");
    vi.stubEnv("COHORT_INTEREST_ID_SECRET", "test-secret");
    Object.defineProperty(adminDb, "runTransaction", {
      configurable: true,
      value: async () => {
        throw new Error("Firestore offline");
      },
    });
    await expect(
      checkFirestoreRateLimit("signup", "one", 1, 60),
    ).rejects.toThrow("Firestore offline");
    expect(fixture.values.size).toBe(0);
  });

  it.each(["corrupt", ["100000"], [Number.NaN], [Number.POSITIVE_INFINITY]])(
    "fails closed for a malformed persisted window: %j",
    async (requests) => {
      await checkFirestoreRateLimit("signup", "one", 1, 60);
      const [path, previous] = [...fixture.values][0]!;
      fixture.seed(path, { ...previous, requests });
      await expect(
        checkFirestoreRateLimit("signup", "one", 1, 60),
      ).rejects.toThrow("Invalid distributed rate limit window");
      expect(fixture.values.get(path)?.["requests"]).toEqual(requests);
    },
  );
});
