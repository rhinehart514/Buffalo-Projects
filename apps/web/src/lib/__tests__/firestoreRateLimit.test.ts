import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { RateLimitOutcome } from "@/lib/http/rateLimit";

const { documents, adminDb } = vi.hoisted(() => {
  const documents = new Map<string, { requests: number[]; expiresAt: Date }>();
  let queue = Promise.resolve();
  const transaction = {
    get: vi.fn(async (key: string) => ({ data: () => documents.get(key) })),
    set: vi.fn((key: string, data: { requests: number[]; expiresAt: Date }) =>
      documents.set(key, data),
    ),
  };
  return {
    documents,
    adminDb: {
      collection: vi.fn(() => ({ doc: (key: string) => key })),
      runTransaction: vi.fn(
        (operation: (tx: typeof transaction) => Promise<RateLimitOutcome>) => {
          const next = queue.then(() => operation(transaction));
          queue = next.then(
            () => undefined,
            () => undefined,
          );
          return next;
        },
      ),
    },
  };
});

vi.mock("@/services/firebaseAdmin", () => ({ adminDb }));
import { checkFirestoreRateLimit } from "@/lib/http/firestoreRateLimit";

describe("Firestore public request budget", () => {
  beforeEach(() => {
    documents.clear();
    vi.stubEnv("FIREBASE_SERVICE_ACCOUNT_BASE64", "");
    vi.stubEnv("COHORT_INTEREST_ID_SECRET", "test-only-identifier-secret");
    vi.spyOn(Date, "now").mockReturnValue(100_000);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it("shares one budget across callers and expires individual requests without a window-boundary burst", async () => {
    const request = () =>
      checkFirestoreRateLimit("signup", "ip:203.0.113.1", 2, 60);
    expect((await request()).allowed).toBe(true);
    vi.mocked(Date.now).mockReturnValue(130_000);
    const concurrent = await Promise.all([request(), request(), request()]);
    expect(concurrent.map((result) => result.allowed)).toEqual([
      true,
      false,
      false,
    ]);
    expect(concurrent[1]).toMatchObject({
      remaining: 0,
      retryAfterSeconds: 30,
    });
    vi.mocked(Date.now).mockReturnValue(160_000);
    expect((await request()).allowed).toBe(true);
    expect((await request()).allowed).toBe(false);
    expect(documents.size).toBe(1);
    expect([...documents.keys()][0]).toMatch(/^[a-f0-9]{64}$/);
    expect(JSON.stringify([...documents])).not.toContain("203.0.113.1");
  });

  it("keeps scopes and callers independent", async () => {
    for (const [scope, identifier] of [
      ["signup", "one"],
      ["signup", "two"],
      ["search", "one"],
    ]) {
      expect(
        (await checkFirestoreRateLimit(scope!, identifier!, 1, 60)).allowed,
      ).toBe(true);
    }
    expect(documents.size).toBe(3);
  });

  it("rejects missing identifier secrets and backend failures", async () => {
    vi.stubEnv("COHORT_INTEREST_ID_SECRET", "");
    await expect(
      checkFirestoreRateLimit("signup", "one", 1, 60),
    ).rejects.toThrow("secret");
    vi.stubEnv("COHORT_INTEREST_ID_SECRET", "test-secret");
    adminDb.runTransaction.mockRejectedValueOnce(
      new Error("Firestore offline"),
    );
    await expect(
      checkFirestoreRateLimit("signup", "one", 1, 60),
    ).rejects.toThrow("Firestore offline");
  });
});
