import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  queryCount: 0,
  queryLimit: 1,
  verified: true,
  mcpEnabled: true,
  type: "accelerator",
  queryWindowStartedAt: new Date("2026-09-01T00:00:00.000Z"),
  queryWindowDays: 30,
}));

const mocks = vi.hoisted(() => {
  const ref = { id: "org-1" };
  let transactionQueue = Promise.resolve();
  const runTransaction = vi.fn(
    <T>(
      callback: (transaction: {
        get: () => Promise<{ exists: boolean; data: () => typeof state }>;
        update: (
          _ref: typeof ref,
          patch: { queryCount: number; queryWindowStartedAt?: Date },
        ) => void;
      }) => Promise<T>,
    ) => {
      const run = transactionQueue.then(() =>
        callback({
          get: async () => ({ exists: true, data: () => ({ ...state }) }),
          update: (_ref, patch) => {
            state.queryCount = patch.queryCount;
            if (patch.queryWindowStartedAt) {
              state.queryWindowStartedAt = patch.queryWindowStartedAt;
            }
          },
        }),
      );
      transactionQueue = run.then(
        () => undefined,
        () => undefined,
      );
      return run;
    },
  );
  return {
    ref,
    runTransaction,
    collection: vi.fn(() => ({ doc: vi.fn(() => ref) })),
  };
});

vi.mock("@/services/firebaseAdmin", () => ({
  adminDb: {
    collection: mocks.collection,
    runTransaction: mocks.runTransaction,
  },
}));

import { reserveDiscoveryOrgQuery } from "@/discovery/discoveryOrgService";

describe("Discovery organization query quota", () => {
  beforeEach(() => {
    state.queryCount = 0;
    state.queryLimit = 1;
    state.verified = true;
    state.mcpEnabled = true;
    state.queryWindowStartedAt = new Date("2026-09-01T00:00:00.000Z");
    mocks.runTransaction.mockClear();
  });

  it("starts a fresh quota window after the configured period", async () => {
    state.queryCount = 1;
    state.queryWindowStartedAt = new Date("2026-08-01T00:00:00.000Z");

    const reservation = await reserveDiscoveryOrgQuery("org-1", {
      now: new Date("2026-09-01T00:00:00.000Z"),
    });

    expect(reservation).toEqual({ ok: true });
    expect(state.queryCount).toBe(1);
    expect(state.queryWindowStartedAt).toEqual(
      new Date("2026-09-01T00:00:00.000Z"),
    );
  });

  it("atomically admits only one concurrent call for the last quota slot", async () => {
    const reservations = await Promise.all([
      reserveDiscoveryOrgQuery("org-1"),
      reserveDiscoveryOrgQuery("org-1"),
    ]);

    expect(reservations).toEqual([
      { ok: true },
      { ok: false, reason: "quota-exceeded" },
    ]);
    expect(state.queryCount).toBe(1);
    expect(mocks.runTransaction).toHaveBeenCalledTimes(2);
  });
});
