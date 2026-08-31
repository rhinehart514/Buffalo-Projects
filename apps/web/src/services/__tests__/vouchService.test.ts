import { beforeEach, describe, expect, it, vi } from "vitest";

import { adminDb } from "@/services/firebaseAdmin";

import {
  createVouchService,
  type VouchServiceDependencies,
  isPublicVouch,
  getVouchByToken,
  getVouchesForBuilder,
  listVouchesForBuilder,
  redeemVouch,
} from "../vouchService";
import type { Vouch } from "@/types/domain";

const submission = {
  authorName: "A witness",
  authorRole: "Peer",
  text: "They shipped the hard part and made the result clearer.",
  relationship: "Collaborator",
  contribution: "Built the first workflow",
  outcome: "A useful result was delivered",
};

interface FakeTransactionReference {
  collection: string;
  id: string;
}

interface FakeTransactionUpdate {
  authorName?: string;
  authorRole?: string;
  text?: string;
  relationship?: string;
  contribution?: string;
  outcome?: string;
  completedAt?: Date | null;
  redeemed?: boolean;
  redeemedAt?: Date | null;
  redeemedVouchId?: string;
}

interface FakeRedemptionResult {
  ok: boolean;
  reason?: "already_redeemed" | "invalid_token";
}

function createHarness(overrides: Partial<VouchServiceDependencies> = {}) {
  const vouches = new Map<string, Vouch>();
  const tokens = new Map<string, Record<string, unknown>>();
  const updates: Array<{ id: string; data: Record<string, unknown> }> = [];
  const transactionUpdates: Array<{
    ref: string;
    data: Record<string, unknown>;
  }> = [];
  let nextId = 1;

  const dependencies: VouchServiceDependencies = {
    randomUUID: () => "generated-token",
    addVouch: async (vouch) => {
      const id = `vouch-${nextId++}`;
      vouches.set(id, { id, ...vouch });
      return id;
    },
    findByToken: async (token) =>
      [...vouches.values()].find((vouch) => vouch.token === token) ?? null,
    updateVouch: async (id, data) => {
      updates.push({ id, data });
    },
    runTransaction: async (callback) =>
      callback({
        getStates: async (vouchId, token) => ({
          vouch: {
            exists: vouches.has(vouchId),
            data: () => vouches.get(vouchId) ?? {},
          },
          token: {
            exists: tokens.has(token),
            data: () => tokens.get(token) ?? {},
          },
        }),
        updateVouch: (id, data) => transactionUpdates.push({ ref: id, data }),
        updateToken: (token, data) =>
          transactionUpdates.push({ ref: token, data }),
      }),
    getCompletedForBuilder: async (builderId) =>
      [...vouches.values()].filter(
        (vouch) => vouch.builderId === builderId && vouch.completedAt,
      ),
    getBuilderVouches: async (builderId) =>
      [...vouches.values()]
        .filter((vouch) => vouch.builderId === builderId)
        .map((vouch) => ({ id: vouch.id, data: () => vouch })),
    getBuilderTokenNotes: async (builderId) =>
      [...tokens.entries()]
        .filter(([, token]) => token["builderId"] === builderId)
        .map(([id, token]) => ({ id, data: () => token })),
  };

  return {
    service: createVouchService({ ...dependencies, ...overrides }),
    vouches,
    tokens,
    updates,
    transactionUpdates,
  };
}

function completedVouch(id: string, visible?: boolean): Vouch {
  return {
    id,
    builderId: "builder-1",
    token: `${id}-token`,
    authorName: "A witness",
    authorRole: "Peer",
    text: "A useful vouch",
    createdAt: new Date("2026-08-24T12:00:00Z"),
    completedAt: new Date("2026-08-25T12:00:00Z"),
    ...(visible === undefined ? {} : { visible }),
  };
}

describe("vouch service", () => {
  let harness = createHarness();

  beforeEach(() => {
    harness = createHarness();
  });

  it("creates a pending vouch", async () => {
    const vouch = await harness.service.createVouch("builder-1", "project-1");

    expect(vouch).toMatchObject({
      id: "vouch-1",
      builderId: "builder-1",
      projectId: "project-1",
      authorName: null,
      completedAt: null,
    });
    expect(vouch.token).toBe("generated-token");
  });

  it("returns null for an unknown token and completes a known token", async () => {
    expect(await harness.service.getVouchByToken("missing")).toBeNull();
    harness.vouches.set("vouch-1", {
      id: "vouch-1",
      builderId: "builder-1",
      token: "token-1",
      authorName: null,
      authorRole: null,
      text: null,
      createdAt: new Date(),
      completedAt: null,
    });

    await harness.service.completeVouch("token-1", submission);

    expect(harness.updates[0]).toEqual(
      expect.objectContaining({
        id: "vouch-1",
        data: expect.objectContaining(submission),
      }),
    );
  });

  it("rejects completion when the token no longer resolves to a vouch", async () => {
    await expect(
      harness.service.completeVouch("missing", submission),
    ).rejects.toThrow("Vouch not found");
  });

  it.each([
    {
      name: "missing token documents",
      vouchExists: true,
      tokenData: undefined,
      reason: "invalid_token" as const,
    },
    {
      name: "tokens linked to another vouch",
      vouchExists: true,
      tokenData: { vouchId: "other-vouch" },
      reason: "invalid_token" as const,
    },
    {
      name: "tokens missing an expiry",
      vouchExists: true,
      tokenData: { vouchId: "vouch-1" },
      reason: "invalid_token" as const,
    },
    {
      name: "tokens with malformed expiry data",
      vouchExists: true,
      tokenData: { vouchId: "vouch-1", expiresAt: "not-a-date" },
      reason: "invalid_token" as const,
    },
    {
      name: "tokens with invalid Date expiry data",
      vouchExists: true,
      tokenData: { vouchId: "vouch-1", expiresAt: new Date("invalid") },
      reason: "invalid_token" as const,
    },
    {
      name: "expired tokens",
      vouchExists: true,
      tokenData: { vouchId: "vouch-1", expiresAt: new Date(0) },
      reason: "invalid_token" as const,
    },
    {
      name: "expired timestamp tokens",
      vouchExists: true,
      tokenData: {
        vouchId: "vouch-1",
        expiresAt: { toDate: () => new Date(0) },
      },
      reason: "invalid_token" as const,
    },
    {
      name: "revoked tokens",
      vouchExists: true,
      tokenData: { vouchId: "vouch-1", revokedAt: new Date() },
      reason: "invalid_token" as const,
    },
    {
      name: "redeemed tokens",
      vouchExists: true,
      tokenData: { vouchId: "vouch-1", redeemed: true },
      reason: "already_redeemed" as const,
    },
  ])("rejects $name atomically", async ({ vouchExists, tokenData, reason }) => {
    if (vouchExists) {
      harness.vouches.set("vouch-1", completedVouch("vouch-1"));
      harness.vouches.get("vouch-1")!.completedAt = null;
    }
    if (tokenData) {
      harness.tokens.set("token-1", tokenData);
    }

    await expect(
      harness.service.redeemVouch("token-1", "vouch-1", submission),
    ).resolves.toEqual({
      ok: false,
      reason,
    });
    expect(harness.transactionUpdates).toHaveLength(0);
  });

  it("updates both vouch and token in one successful transaction", async () => {
    harness.vouches.set("vouch-1", completedVouch("vouch-1"));
    harness.vouches.get("vouch-1")!.completedAt = null;
    harness.tokens.set("token-1", {
      vouchId: "vouch-1",
      expiresAt: new Date(Date.now() + 86_400_000),
    });

    await expect(
      harness.service.redeemVouch("token-1", "vouch-1", submission),
    ).resolves.toEqual({
      ok: true,
    });

    expect(harness.transactionUpdates).toHaveLength(2);
    expect(harness.transactionUpdates[0]).toEqual(
      expect.objectContaining({
        ref: "vouch-1",
        data: expect.objectContaining({ authorName: "A witness" }),
      }),
    );
    expect(harness.transactionUpdates[1]).toEqual(
      expect.objectContaining({
        ref: "token-1",
        data: {
          redeemed: true,
          redeemedAt: expect.anything(),
          redeemedVouchId: "vouch-1",
        },
      }),
    );
  });

  it("does not redeem a vouch that is already completed", async () => {
    harness.vouches.set("vouch-1", completedVouch("vouch-1"));
    harness.tokens.set("token-1", { vouchId: "vouch-1" });

    await expect(
      harness.service.redeemVouch("token-1", "vouch-1", submission),
    ).resolves.toEqual({ ok: false, reason: "already_redeemed" });
    expect(harness.transactionUpdates).toHaveLength(0);
  });

  it("treats only explicit false as hidden for public records", () => {
    expect(isPublicVouch(completedVouch("hidden", false))).toBe(false);
    expect(isPublicVouch(completedVouch("visible", true))).toBe(true);
    expect(isPublicVouch(completedVouch("legacy"))).toBe(true);
  });

  it("filters hidden completed vouches unless moderation explicitly includes them", async () => {
    harness.vouches.set("visible", completedVouch("visible", true));
    harness.vouches.set("hidden", completedVouch("hidden", false));

    await expect(
      harness.service.getVouchesForBuilder("builder-1"),
    ).resolves.toHaveLength(1);
    await expect(
      harness.service.getVouchesForBuilder("builder-1", {
        includeHidden: true,
      }),
    ).resolves.toHaveLength(2);
  });

  it("joins owner notes, sorts completed before pending, and tolerates token-note failures", async () => {
    const pending = completedVouch("pending");
    pending.completedAt = null;
    pending.createdAt = new Date("2026-08-24T12:00:00Z");
    const completed = completedVouch("completed");
    harness.vouches.set("pending", pending);
    harness.vouches.set("completed", completed);
    harness.tokens.set("token-1", {
      builderId: "builder-1",
      vouchId: "pending",
      note: "Please speak to this work.",
    });

    await expect(
      harness.service.listVouchesForBuilder("builder-1"),
    ).resolves.toEqual([
      expect.objectContaining({ id: "completed", status: "completed" }),
      expect.objectContaining({
        id: "pending",
        status: "pending",
        note: "Please speak to this work.",
      }),
    ]);
  });

  it("keeps owner summaries available when token-note reads fail", async () => {
    const failingNotes = createHarness({
      getBuilderTokenNotes: async () => {
        throw new Error("token notes unavailable");
      },
    });
    failingNotes.vouches.set("pending", completedVouch("pending"));
    failingNotes.vouches.get("pending")!.completedAt = null;

    await expect(
      failingNotes.service.listVouchesForBuilder("builder-1"),
    ).resolves.toEqual([
      expect.objectContaining({ id: "pending", status: "pending", note: null }),
    ]);
  });

  it("returns an empty owner summary when the vouch read fails", async () => {
    const failingVouches = createHarness({
      getBuilderVouches: async () => {
        throw new Error("vouches unavailable");
      },
    });

    await expect(
      failingVouches.service.listVouchesForBuilder("builder-1"),
    ).resolves.toEqual([]);
  });

  it("returns no owner summaries when the account has no vouch documents", async () => {
    await expect(
      harness.service.listVouchesForBuilder("builder-1"),
    ).resolves.toEqual([]);
  });

  it("serializes timestamp-like and malformed dates without leaking raw values", async () => {
    const serialized = createHarness({
      getBuilderVouches: async () => [
        {
          id: "timestamped",
          data: () => ({
            createdAt: { toDate: () => new Date("2026-08-20T00:00:00Z") },
            completedAt: { toDate: () => new Date("2026-08-21T00:00:00Z") },
            authorName: "Witness",
          }),
        },
        {
          id: "broken",
          data: () => ({
            createdAt: {
              toDate: () => {
                throw new Error("bad timestamp");
              },
            },
            completedAt: "not-a-date",
            authorName: " ",
          }),
        },
        {
          id: "boolean-date",
          data: () => ({ completedAt: true }),
        },
      ],
    });

    await expect(
      serialized.service.listVouchesForBuilder("builder-1"),
    ).resolves.toEqual([
      expect.objectContaining({
        id: "timestamped",
        status: "completed",
        requestedAt: "2026-08-20T00:00:00.000Z",
        completedAt: "2026-08-21T00:00:00.000Z",
      }),
      expect.objectContaining({
        id: "broken",
        status: "pending",
        requestedAt: null,
        completedAt: null,
        authorName: null,
      }),
      expect.objectContaining({
        id: "boolean-date",
        status: "pending",
        completedAt: null,
      }),
    ]);
  });

  it("covers the default Firestore adapters through a narrow in-memory collection seam", async () => {
    const vouchDocuments = [
      {
        id: "default-vouch",
        data: () => ({
          builderId: "builder-1",
          token: "token-1",
          createdAt: new Date("2026-08-20T00:00:00Z"),
          completedAt: new Date("2026-08-21T00:00:00Z"),
          authorName: "Witness",
          privateToken: "must-not-be-returned",
        }),
      },
    ];
    const tokenDocuments = [
      {
        id: "token-1",
        data: () => ({
          builderId: "builder-1",
          vouchId: "default-vouch",
          note: "Review this result.",
        }),
      },
    ];
    const originalCollection = adminDb.collection.bind(adminDb);
    const originalRunTransaction = adminDb.runTransaction.bind(adminDb);
    const collection = (name: string) => {
      const query = {
        where: (_field: string, _operator: string, _value: string) => query,
        orderBy: (_field: string, _direction: string) => query,
        limit: (_count: number) => query,
        doc: (_id: string) => ({ collection: name, id: _id }),
        get: async () => ({
          empty: name !== "vouches",
          docs: name === "vouches" ? vouchDocuments : tokenDocuments,
        }),
      };
      return query;
    };
    const collectionSpy = vi.fn(collection);
    const runTransactionSpy = vi.fn(
      async (
        callback: (transaction: {
          getAll: (...refs: FakeTransactionReference[]) => Promise<
            Array<{
              exists: boolean;
              data: () => { completedAt: Date | null; vouchId?: string };
            }>
          >;
          update: (
            ref: FakeTransactionReference,
            data: FakeTransactionUpdate,
          ) => void;
        }) => Promise<FakeRedemptionResult>,
      ) =>
        callback({
          getAll: async (..._refs: FakeTransactionReference[]) => [
            {
              exists: true,
              data: () => ({ completedAt: null, vouchId: undefined }),
            },
            {
              exists: true,
              data: () => ({
                completedAt: null,
                vouchId: "default-vouch",
                expiresAt: new Date("2099-01-01T00:00:00Z"),
              }),
            },
          ],
          update: (
            _ref: FakeTransactionReference,
            _data: FakeTransactionUpdate,
          ) => undefined,
        }),
    );
    Object.defineProperty(adminDb, "collection", {
      configurable: true,
      value: collectionSpy,
    });
    Object.defineProperty(adminDb, "runTransaction", {
      configurable: true,
      value: runTransactionSpy,
    });

    try {
      await expect(listVouchesForBuilder("builder-1")).resolves.toEqual([
        expect.objectContaining({
          id: "default-vouch",
          status: "completed",
          note: "Review this result.",
        }),
      ]);
      expect(collectionSpy).toHaveBeenCalledWith("vouches");
      expect(collectionSpy).toHaveBeenCalledWith("vouchTokens");
      await expect(getVouchesForBuilder("builder-1")).resolves.toHaveLength(1);
      await expect(getVouchByToken("token-1")).resolves.toMatchObject({
        id: "default-vouch",
        token: "token-1",
      });
      await expect(
        redeemVouch("token-1", "default-vouch", submission),
      ).resolves.toEqual({ ok: true });
    } finally {
      Object.defineProperty(adminDb, "collection", {
        configurable: true,
        value: originalCollection,
      });
      Object.defineProperty(adminDb, "runTransaction", {
        configurable: true,
        value: originalRunTransaction,
      });
    }
  });
});
