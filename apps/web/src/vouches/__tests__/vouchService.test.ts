import { beforeEach, describe, expect, it, vi } from "vitest";
import { Timestamp } from "firebase-admin/firestore";

import { adminDb } from "@/services/firebaseAdmin";

import {
  createVouchService,
  type VouchServiceDependencies,
  hydrateVouch,
  isPublicVouch,
  getVouchByToken,
  getVouchesForBuilder,
  issueVouchToken,
  listVouchesForBuilder,
  redeemVouch,
  revokeVouchToken,
} from "@/vouches/vouchService";
import type { Vouch } from "@buffalo/schema";

const submission = {
  authorName: "A witness",
  authorRole: "Peer",
  text: "They shipped the hard part and made the result clearer.",
  relationship: "Collaborator",
  contribution: "Built the first workflow",
  outcome: "A useful result was delivered",
};

// These adapter tests replace collection/transaction behavior below. Never
// initialize the production Admin SDK just to capture its original methods.
vi.mock("@/services/firebaseAdmin", () => ({
  adminDb: { collection: vi.fn(), runTransaction: vi.fn() },
}));

interface FakeTransactionReference {
  collection: string;
  id: string;
}

interface FakeTransactionUpdate {
  authorName?: string;
  authorRole?: string | null;
  text?: string;
  relationship?: string;
  contribution?: string;
  outcome?: string;
  completedAt?: Date | null;
  redeemed?: boolean;
  redeemedAt?: Date | null;
  redeemedVouchId?: string;
  revokedAt?: Date | null;
}

interface FakeRedemptionResult {
  ok: boolean;
  reason?:
    | "already_redeemed"
    | "invalid_submission"
    | "invalid_token"
    | "not_found"
    | "not_authorized";
}

function createHarness(overrides: Partial<VouchServiceDependencies> = {}) {
  const vouches = new Map<string, Vouch & { takeBackHash?: string }>();
  const tokens = new Map<string, Record<string, unknown>>();
  const builders = new Map<string, Record<string, unknown>>([
    ["builder-1", { status: "active" }],
  ]);
  const transactionUpdates: Array<{
    ref: string;
    data: Record<string, unknown>;
  }> = [];
  const transactionDeletes: string[] = [];

  const dependencies: VouchServiceDependencies = {
    findByToken: async (token) =>
      [...vouches.values()].find((vouch) => vouch.token === token) ?? null,
    findByTakeBackHash: async (hash) =>
      [...vouches.values()].find((vouch) => vouch.takeBackHash === hash) ??
      null,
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
        getBuilder: async (builderId) => ({
          exists: builders.has(builderId),
          data: () => builders.get(builderId) ?? {},
        }),
        getToken: async (token) => ({
          exists: tokens.has(token),
          data: () => tokens.get(token) ?? {},
        }),
        getVouch: async (vouchId) => ({
          exists: vouches.has(vouchId),
          data: () => vouches.get(vouchId) ?? {},
        }),
        updateVouch: (id, data) => transactionUpdates.push({ ref: id, data }),
        updateToken: (token, data) =>
          transactionUpdates.push({ ref: token, data }),
        deleteVouch: (vouchId) => transactionDeletes.push(vouchId),
      }),
    getCompletedForBuilder: async (builderId) =>
      [...vouches.values()].filter(
        (vouch) => vouch.builderId === builderId && vouch.completedAt,
      ),
    getBuilderVouches: async (builderId) =>
      [...vouches.values()].filter((vouch) => vouch.builderId === builderId),
    getBuilderTokenNotes: async (builderId) =>
      [...tokens.entries()]
        .filter(([, token]) => token["builderId"] === builderId)
        .map(([id, token]) => ({ id, data: () => token })),
  };

  return {
    service: createVouchService({ ...dependencies, ...overrides }),
    vouches,
    tokens,
    builders,
    transactionUpdates,
    transactionDeletes,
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

  it("returns null for an unknown token", async () => {
    expect(await harness.service.getVouchByToken("missing")).toBeNull();
  });

  it.each([
    ["authorName", "x".repeat(101)],
    ["authorRole", "x".repeat(101)],
    ["relationship", "x".repeat(101)],
    ["contribution", "x".repeat(201)],
    ["outcome", "x".repeat(301)],
    ["text", "x".repeat(601)],
  ])(
    "rejects an oversized %s before opening a transaction",
    async (field, value) => {
      await expect(
        harness.service.redeemVouch("token-1", "vouch-1", {
          ...submission,
          [field]: value,
        }),
      ).resolves.toEqual({ ok: false, reason: "invalid_submission" });
      expect(harness.transactionUpdates).toHaveLength(0);
      expect(harness.transactionDeletes).toHaveLength(0);
    },
  );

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
      harness.vouches.get("vouch-1")!.token = "token-1";
    }
    if (tokenData) {
      harness.tokens.set("token-1", {
        builderId: "builder-1",
        ...tokenData,
      });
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
    harness.vouches.get("vouch-1")!.token = "token-1";
    harness.vouches.get("vouch-1")!.projectId = "project-1";
    harness.tokens.set("token-1", {
      builderId: "builder-1",
      vouchId: "vouch-1",
      projectId: "project-1",
      expiresAt: new Date(Date.now() + 86_400_000),
    });

    await expect(
      harness.service.redeemVouch("token-1", "vouch-1", submission),
    ).resolves.toEqual({
      ok: true,
      takeBackSecret: expect.stringMatching(/^[\w-]{32}$/u),
    });

    expect(harness.transactionUpdates).toHaveLength(2);
    expect(harness.transactionUpdates[0]).toEqual(
      expect.objectContaining({
        ref: "vouch-1",
        data: expect.objectContaining({
          authorName: "A witness",
          takeBackHash: expect.stringMatching(/^[0-9a-f]{64}$/u),
        }),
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

  it("persists an omitted witness role as canonical null", async () => {
    harness.vouches.set("vouch-1", completedVouch("vouch-1"));
    harness.vouches.get("vouch-1")!.completedAt = null;
    harness.vouches.get("vouch-1")!.token = "token-1";
    harness.tokens.set("token-1", {
      builderId: "builder-1",
      vouchId: "vouch-1",
      expiresAt: new Date(Date.now() + 86_400_000),
    });

    await expect(
      harness.service.redeemVouch("token-1", "vouch-1", {
        ...submission,
        authorRole: null,
      }),
    ).resolves.toMatchObject({ ok: true });

    expect(harness.transactionUpdates[0]).toEqual(
      expect.objectContaining({
        ref: "vouch-1",
        data: expect.objectContaining({ authorRole: null }),
      }),
    );
  });

  it.each(["suspended", "deleted", "disabled"])(
    "does not consume a token or write witness data for a %s Builder",
    async (status) => {
      harness.vouches.set("vouch-1", completedVouch("vouch-1"));
      harness.vouches.get("vouch-1")!.completedAt = null;
      harness.vouches.get("vouch-1")!.token = "token-1";
      harness.tokens.set("token-1", {
        builderId: "builder-1",
        vouchId: "vouch-1",
        expiresAt: new Date(Date.now() + 86_400_000),
      });
      harness.builders.set("builder-1", { status });

      await expect(
        harness.service.redeemVouch("token-1", "vouch-1", submission),
      ).resolves.toEqual({ ok: false, reason: "invalid_token" });
      expect(harness.transactionUpdates).toHaveLength(0);
    },
  );

  it("fails closed when the target Builder record is missing", async () => {
    harness.vouches.set("vouch-1", completedVouch("vouch-1"));
    harness.vouches.get("vouch-1")!.completedAt = null;
    harness.vouches.get("vouch-1")!.token = "token-1";
    harness.tokens.set("token-1", {
      builderId: "builder-1",
      vouchId: "vouch-1",
      expiresAt: new Date(Date.now() + 86_400_000),
    });
    harness.builders.delete("builder-1");

    await expect(
      harness.service.redeemVouch("token-1", "vouch-1", submission),
    ).resolves.toEqual({ ok: false, reason: "invalid_token" });
    expect(harness.transactionUpdates).toHaveLength(0);
  });

  it("does not redeem a vouch that is already completed", async () => {
    harness.vouches.set("vouch-1", completedVouch("vouch-1"));
    harness.vouches.get("vouch-1")!.token = "token-1";
    harness.tokens.set("token-1", {
      builderId: "builder-1",
      vouchId: "vouch-1",
    });

    await expect(
      harness.service.redeemVouch("token-1", "vouch-1", submission),
    ).resolves.toEqual({ ok: false, reason: "already_redeemed" });
    expect(harness.transactionUpdates).toHaveLength(0);
  });

  it.each([
    {
      name: "a Vouch token mismatch",
      vouch: { token: "other-token" },
      token: {},
    },
    {
      name: "a token Builder mismatch",
      vouch: {},
      token: { builderId: "builder-2" },
    },
    {
      name: "a Project present only on the Vouch",
      vouch: { projectId: "project-1" },
      token: {},
    },
    {
      name: "a Project present only on the token",
      vouch: {},
      token: { projectId: "project-1" },
    },
    {
      name: "different Project ids",
      vouch: { projectId: "project-1" },
      token: { projectId: "project-2" },
    },
  ])(
    "rejects cross-pair corruption from $name without writes",
    async ({ vouch, token }) => {
      const pending = completedVouch("vouch-1");
      pending.completedAt = null;
      pending.token = "token-1";
      Object.assign(pending, vouch);
      harness.vouches.set(pending.id, pending);
      harness.tokens.set("token-1", {
        builderId: "builder-1",
        vouchId: pending.id,
        expiresAt: new Date(Date.now() + 86_400_000),
        ...token,
      });

      await expect(
        harness.service.redeemVouch("token-1", pending.id, submission),
      ).resolves.toEqual({ ok: false, reason: "invalid_token" });
      expect(harness.transactionUpdates).toHaveLength(0);
      expect(harness.transactionDeletes).toHaveLength(0);
    },
  );

  it("atomically revokes an owned token and removes its pending Vouch", async () => {
    const pending = completedVouch("vouch-1");
    pending.completedAt = null;
    harness.vouches.set(pending.id, pending);
    harness.tokens.set(pending.token, {
      builderId: "builder-1",
      token: pending.token,
      vouchId: pending.id,
      expiresAt: new Date(Date.now() + 86_400_000),
    });

    await expect(
      harness.service.revokeVouchToken("builder-1", pending.token),
    ).resolves.toEqual({ ok: true });

    expect(harness.transactionDeletes).toEqual([pending.id]);
    expect(harness.transactionUpdates).toEqual([
      {
        ref: pending.token,
        data: { revokedAt: expect.anything() },
      },
    ]);
  });

  it("cleans up a legacy revoked pending Vouch without rewriting revokedAt", async () => {
    const pending = completedVouch("legacy-pending");
    pending.completedAt = null;
    harness.vouches.set(pending.id, pending);
    harness.tokens.set(pending.token, {
      builderId: "builder-1",
      token: pending.token,
      vouchId: pending.id,
      revokedAt: new Date("2026-08-20T00:00:00Z"),
      redeemed: true,
    });

    await expect(
      harness.service.revokeVouchToken("builder-1", pending.token),
    ).resolves.toEqual({ ok: true });

    expect(harness.transactionDeletes).toEqual([pending.id]);
    expect(harness.transactionUpdates).toHaveLength(0);
  });

  it("makes repeated revocation idempotent after the pending Vouch is gone", async () => {
    harness.tokens.set("revoked-token", {
      builderId: "builder-1",
      token: "revoked-token",
      vouchId: "removed-vouch",
      revokedAt: new Date("2026-08-20T00:00:00Z"),
    });

    await expect(
      harness.service.revokeVouchToken("builder-1", "revoked-token"),
    ).resolves.toEqual({ ok: true });

    expect(harness.transactionDeletes).toHaveLength(0);
    expect(harness.transactionUpdates).toHaveLength(0);
  });

  it("preserves a completed attestation when redemption wins the race", async () => {
    const completed = completedVouch("completed-first");
    harness.vouches.set(completed.id, completed);
    harness.tokens.set(completed.token, {
      builderId: "builder-1",
      token: completed.token,
      vouchId: completed.id,
      redeemed: true,
      redeemedVouchId: completed.id,
    });

    await expect(
      harness.service.revokeVouchToken("builder-1", completed.token),
    ).resolves.toEqual({ ok: true });

    expect(harness.transactionDeletes).toHaveLength(0);
    expect(harness.transactionUpdates).toHaveLength(0);
    expect(harness.vouches.get(completed.id)).toBe(completed);
  });

  it("makes cancellation the only terminal state when revocation wins the race", async () => {
    const pending = completedVouch("cancelled-first");
    pending.completedAt = null;
    harness.vouches.set(pending.id, pending);
    harness.tokens.set(pending.token, {
      builderId: "builder-1",
      token: pending.token,
      vouchId: pending.id,
      expiresAt: new Date(Date.now() + 86_400_000),
    });

    await expect(
      harness.service.revokeVouchToken("builder-1", pending.token),
    ).resolves.toEqual({ ok: true });

    // Apply the committed cancellation before representing the transaction
    // retry that Firestore performs for a concurrent redemption.
    harness.vouches.delete(pending.id);
    harness.tokens.get(pending.token)!["revokedAt"] = new Date();
    await expect(
      harness.service.redeemVouch(pending.token, pending.id, submission),
    ).resolves.toEqual({ ok: false, reason: "invalid_token" });
  });

  it.each([
    {
      name: "a foreign owner",
      token: {
        builderId: "builder-2",
        vouchId: "vouch-1",
      },
      includeVouch: true,
    },
    {
      name: "a missing linked Vouch id",
      token: { builderId: "builder-1" },
      includeVouch: false,
    },
    {
      name: "a non-reciprocal Vouch link",
      token: {
        builderId: "builder-1",
        vouchId: "vouch-1",
      },
      includeVouch: true,
      wrongToken: true,
    },
  ])(
    "never mutates records for $name",
    async ({ token, includeVouch, wrongToken }) => {
      if (includeVouch) {
        const pending = completedVouch("vouch-1");
        pending.completedAt = null;
        if (!wrongToken) {
          pending.token = "token-1";
        }
        harness.vouches.set(pending.id, pending);
      }
      harness.tokens.set("token-1", token);

      await expect(
        harness.service.revokeVouchToken("builder-1", "token-1"),
      ).resolves.toEqual({ ok: false, reason: "not_authorized" });
      expect(harness.transactionDeletes).toHaveLength(0);
      expect(harness.transactionUpdates).toHaveLength(0);
    },
  );

  it.each([
    {
      name: "a mismatched stored token value",
      vouch: {},
      token: { token: "other-token" },
    },
    {
      name: "a Project present only on the Vouch",
      vouch: { projectId: "project-1" },
      token: {},
    },
    {
      name: "a Project present only on the token",
      vouch: {},
      token: { projectId: "project-1" },
    },
    {
      name: "different Project ids",
      vouch: { projectId: "project-1" },
      token: { projectId: "project-2" },
    },
  ])(
    "quarantines $name during revocation without writes",
    async ({ vouch, token }) => {
      const pending = completedVouch("vouch-1");
      pending.completedAt = null;
      pending.token = "token-1";
      Object.assign(pending, vouch);
      harness.vouches.set(pending.id, pending);
      harness.tokens.set("token-1", {
        builderId: "builder-1",
        token: "token-1",
        vouchId: pending.id,
        ...token,
      });

      await expect(
        harness.service.revokeVouchToken("builder-1", "token-1"),
      ).resolves.toEqual({ ok: false, reason: "not_authorized" });
      expect(harness.transactionDeletes).toHaveLength(0);
      expect(harness.transactionUpdates).toHaveLength(0);
    },
  );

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

  it("distinguishes a genuine zero completed count from storage failure", async () => {
    await expect(
      harness.service.countCompletedVouchesForBuilder("builder-1"),
    ).resolves.toBe(0);

    const unavailable = createHarness({
      getCompletedForBuilder: async () => {
        throw new Error("Firestore unavailable");
      },
    });
    await expect(
      unavailable.service.countCompletedVouchesForBuilder("builder-1"),
    ).rejects.toThrow("Firestore unavailable");
  });

  it("joins owner notes and sorts completed before live pending requests", async () => {
    const pending = completedVouch("pending");
    pending.completedAt = null;
    pending.createdAt = new Date("2026-08-24T12:00:00Z");
    const completed = completedVouch("completed");
    harness.vouches.set("pending", pending);
    harness.vouches.set("completed", completed);
    harness.tokens.set(pending.token, {
      builderId: "builder-1",
      token: pending.token,
      vouchId: "pending",
      note: "Please speak to this work.",
      expiresAt: new Date(Date.now() + 86_400_000),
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

  describe("a witness taking back what they said", () => {
    async function redeemed() {
      harness.vouches.set("vouch-1", completedVouch("vouch-1"));
      harness.vouches.get("vouch-1")!.completedAt = null;
      harness.vouches.get("vouch-1")!.token = "token-1";
      harness.tokens.set("token-1", {
        builderId: "builder-1",
        vouchId: "vouch-1",
        expiresAt: new Date(Date.now() + 86_400_000),
      });
      const result = await harness.service.redeemVouch(
        "token-1",
        "vouch-1",
        submission,
      );
      if (!result.ok) {
        throw new Error("fixture did not redeem");
      }
      // The fake transaction records writes; apply the hash like Firestore would.
      const write = harness.transactionUpdates[0]!.data;
      Object.assign(harness.vouches.get("vouch-1")!, {
        takeBackHash: write["takeBackHash"],
        completedAt: new Date(),
      });
      harness.transactionUpdates.length = 0;
      return result.takeBackSecret;
    }

    it("shows the witness their own words and deletes them on withdrawal", async () => {
      const secret = await redeemed();

      await expect(harness.service.previewTakeBack(secret)).resolves.toEqual({
        builderId: "builder-1",
        projectId: null,
        authorName: "A witness",
        text: expect.any(String),
      });
      await expect(harness.service.withdrawVouch(secret)).resolves.toEqual({
        ok: true,
      });
      expect(harness.transactionDeletes).toEqual(["vouch-1"]);
      expect(harness.transactionUpdates).toEqual([
        {
          ref: "token-1",
          data: { withdrawnAt: expect.anything() },
        },
      ]);
    });

    it("stores only a hash, so the link's secret is not in storage", async () => {
      const secret = await redeemed();
      const stored = harness.vouches.get("vouch-1")!.takeBackHash;
      expect(stored).toMatch(/^[0-9a-f]{64}$/u);
      expect(stored).not.toContain(secret);
    });

    it("does nothing for a link that matches no vouch", async () => {
      await expect(harness.service.withdrawVouch("nope")).resolves.toEqual({
        ok: false,
        reason: "not_found",
      });
      await expect(harness.service.previewTakeBack("nope")).resolves.toBeNull();
      expect(harness.transactionDeletes).toHaveLength(0);
    });

    it("refuses when the vouch changed between lookup and write", async () => {
      const secret = await redeemed();
      const other = createHarness({
        findByTakeBackHash: async () => harness.vouches.get("vouch-1")!,
      });
      // The transaction sees no such vouch: nothing is deleted.
      await expect(other.service.withdrawVouch(secret)).resolves.toEqual({
        ok: false,
        reason: "not_found",
      });
      expect(other.transactionDeletes).toHaveLength(0);
    });
  });

  describe("the owner hiding a vouch on their own page", () => {
    it("hides one of their own and shows it again", async () => {
      harness.vouches.set("v", completedVouch("v"));

      await expect(
        harness.service.setOwnVouchVisibility({
          builderId: "builder-1",
          id: "v",
          visible: false,
        }),
      ).resolves.toEqual({ ok: true });
      expect(harness.transactionUpdates.at(-1)).toEqual({
        ref: "v",
        data: { visible: false, hiddenBy: "owner" },
      });

      harness.vouches.set("v", {
        ...completedVouch("v", false),
        hiddenBy: "owner",
      });
      await expect(
        harness.service.setOwnVouchVisibility({
          builderId: "builder-1",
          id: "v",
          visible: true,
        }),
      ).resolves.toEqual({ ok: true });
      expect(harness.transactionUpdates.at(-1)?.data["visible"]).toBe(true);
    });

    it("cannot show what moderation hid", async () => {
      harness.vouches.set("v", completedVouch("v", false));
      await expect(
        harness.service.setOwnVouchVisibility({
          builderId: "builder-1",
          id: "v",
          visible: true,
        }),
      ).resolves.toEqual({ ok: false, reason: "held_by_moderation" });
      expect(harness.transactionUpdates).toHaveLength(0);
    });

    it("does not touch another builder's vouch or a pending request", async () => {
      harness.vouches.set("v", completedVouch("v"));
      const pending = completedVouch("p");
      pending.completedAt = null;
      harness.vouches.set("p", pending);
      for (const [builderId, id] of [
        ["builder-2", "v"],
        ["builder-1", "p"],
        ["builder-1", "missing"],
      ] as const) {
        await expect(
          harness.service.setOwnVouchVisibility({
            builderId,
            id,
            visible: false,
          }),
        ).resolves.toEqual({ ok: false, reason: "not_found" });
      }
      expect(harness.transactionUpdates).toHaveLength(0);
    });
  });

  it("tells the owner when moderation hid a received vouch", async () => {
    harness.vouches.set("shown", completedVouch("shown"));
    harness.vouches.set("hidden", completedVouch("hidden", false));

    const summaries = await harness.service.listVouchesForBuilder("builder-1");

    expect(
      Object.fromEntries(summaries.map(({ id, visible }) => [id, visible])),
    ).toEqual({ shown: true, hidden: false });
  });

  it("keeps completed summaries but fails pending requests closed when token reads fail", async () => {
    const failingNotes = createHarness({
      getBuilderTokenNotes: async () => {
        throw new Error("token notes unavailable");
      },
    });
    failingNotes.vouches.set("pending", completedVouch("pending"));
    failingNotes.vouches.get("pending")!.completedAt = null;
    failingNotes.vouches.set("completed", completedVouch("completed"));

    await expect(
      failingNotes.service.listVouchesForBuilder("builder-1"),
    ).resolves.toEqual([
      expect.objectContaining({ id: "completed", status: "completed" }),
    ]);
  });

  it.each([
    {
      name: "revoked",
      tokenState: { revokedAt: new Date(), redeemed: true },
    },
    {
      name: "expired",
      tokenState: { expiresAt: new Date(0) },
    },
    {
      name: "redeemed",
      tokenState: { redeemed: true, redeemedVouchId: "pending" },
    },
  ])(
    "excludes $name request shells from owner summaries",
    async ({ tokenState }) => {
      const pending = completedVouch("pending");
      pending.completedAt = null;
      harness.vouches.set(pending.id, pending);
      harness.tokens.set(pending.token, {
        builderId: "builder-1",
        token: pending.token,
        vouchId: pending.id,
        ...tokenState,
      });

      await expect(
        harness.service.listVouchesForBuilder("builder-1"),
      ).resolves.toEqual([]);
    },
  );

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

  it("hydrates Firestore timestamps into canonical Dates and drops unknown fields", () => {
    const vouch = hydrateVouch("timestamped", {
      builderId: "builder-1",
      token: "token-1",
      authorName: "Witness",
      authorRole: "Mentor",
      text: "Observed the work.",
      createdAt: Timestamp.fromDate(new Date("2026-08-20T00:00:00Z")),
      completedAt: Timestamp.fromDate(new Date("2026-08-21T00:00:00Z")),
      privateToken: "must-not-survive-hydration",
    });

    expect(vouch.createdAt).toEqual(new Date("2026-08-20T00:00:00Z"));
    expect(vouch.completedAt).toEqual(new Date("2026-08-21T00:00:00Z"));
    expect(vouch).not.toHaveProperty("privateToken");
  });

  it("normalizes legacy pending witness fields to canonical null", () => {
    expect(
      hydrateVouch("legacy-pending", {
        builderId: "builder-1",
        token: "token-1",
        createdAt: "2026-08-20T00:00:00Z",
      }),
    ).toMatchObject({
      authorName: null,
      authorRole: null,
      text: null,
      completedAt: null,
    });
  });

  it.each([
    ["a missing builder", { token: "token", createdAt: new Date() }],
    [
      "a malformed required timestamp",
      {
        builderId: "builder-1",
        token: "token",
        createdAt: {
          toDate: () => {
            throw new Error("bad timestamp");
          },
        },
      },
    ],
    [
      "a malformed completion timestamp",
      {
        builderId: "builder-1",
        token: "token",
        createdAt: new Date(),
        completedAt: { _seconds: 1, _nanoseconds: 2 },
      },
    ],
    [
      "a malformed witness field",
      {
        builderId: "builder-1",
        token: "token",
        authorName: 42,
        createdAt: new Date(),
      },
    ],
  ])("fails closed for persisted Vouches with %s", (_label, raw) => {
    expect(() => hydrateVouch("malformed", raw)).toThrow(
      /Invalid persisted Vouch/,
    );
  });

  it("atomically issues a projectless Vouch request", async () => {
    const originalCollection = adminDb.collection.bind(adminDb);
    const originalRunTransaction = adminDb.runTransaction.bind(adminDb);
    const vouchRef = { collection: "vouches", id: "vouch-atomic" };
    const tokenRef = { collection: "vouchTokens", id: "token-atomic" };
    const builderRef = { collection: "builders", id: "co-owner" };
    const collectionSpy = vi.fn((name: string) => {
      if (name === "vouches") {
        return { doc: () => vouchRef };
      }
      if (name === "vouchTokens") {
        return { doc: () => tokenRef };
      }
      return { doc: () => builderRef };
    });
    const create = vi.fn();
    let builderStatus = "active";
    const runTransaction = vi.fn(
      async <Result>(
        callback: (transaction: {
          get: () => Promise<{
            exists: boolean;
            data: () => Record<string, unknown>;
          }>;
          create: typeof create;
        }) => Promise<Result>,
      ): Promise<Result> =>
        callback({
          get: async () => ({
            exists: true,
            data: () => ({ status: builderStatus }),
          }),
          create,
        }),
    );
    Object.defineProperty(adminDb, "collection", {
      configurable: true,
      value: collectionSpy,
    });
    Object.defineProperty(adminDb, "runTransaction", {
      configurable: true,
      value: runTransaction,
    });

    try {
      await expect(
        issueVouchToken({
          builderId: "co-owner",
          token: "token-atomic",
          note: "Review this",
          expiresAt: new Date("2026-09-30T00:00:00Z"),
        }),
      ).resolves.toEqual({ vouchId: "vouch-atomic" });

      expect(runTransaction).toHaveBeenCalledOnce();
      expect(create).toHaveBeenCalledTimes(2);
      expect(create).toHaveBeenNthCalledWith(
        1,
        vouchRef,
        expect.objectContaining({
          builderId: "co-owner",
          token: "token-atomic",
          completedAt: null,
        }),
      );
      expect(create).toHaveBeenNthCalledWith(
        2,
        tokenRef,
        expect.objectContaining({
          builderId: "co-owner",
          token: "token-atomic",
          vouchId: "vouch-atomic",
          redeemed: false,
        }),
      );
      expect(create.mock.calls[0]?.[1]).not.toHaveProperty("projectId");
      expect(create.mock.calls[1]?.[1]).not.toHaveProperty("projectId");

      create.mockClear();
      builderStatus = "suspended";
      await expect(
        issueVouchToken({
          builderId: "co-owner",
          token: "token-atomic",
          expiresAt: new Date("2026-09-30T00:00:00Z"),
        }),
      ).resolves.toBeNull();
      expect(create).not.toHaveBeenCalled();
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

  it("transactionally rechecks Project authority before issuing a linked request", async () => {
    const originalCollection = adminDb.collection.bind(adminDb);
    const originalRunTransaction = adminDb.runTransaction.bind(adminDb);
    const vouchRef = { collection: "vouches", id: "vouch-project" };
    const tokenRef = { collection: "vouchTokens", id: "token-project" };
    const projectRef = {
      collection: "projects",
      id: "canonical-project",
      storageOwnerId: "storage-owner",
    };
    const collectionSpy = vi.fn((name: string) => {
      if (name === "vouches") {
        return { doc: () => vouchRef };
      }
      if (name === "vouchTokens") {
        return { doc: () => tokenRef };
      }
      return {
        doc: (storageOwnerId: string) => ({
          id: storageOwnerId,
          collection: () => ({
            doc: (id: string) => ({ ...projectRef, id, storageOwnerId }),
          }),
        }),
      };
    });
    let coOwnerIds = ["co-owner"];
    const create = vi.fn();
    const runTransaction = vi.fn(
      async <Result>(
        callback: (transaction: {
          get: (ref: typeof projectRef) => Promise<{
            exists: boolean;
            id: string;
            data: () => Record<string, unknown>;
          }>;
          create: typeof create;
        }) => Promise<Result>,
      ): Promise<Result> =>
        callback({
          get: async (ref) =>
            ref.id === "co-owner"
              ? {
                  exists: true,
                  id: ref.id,
                  data: () => ({ status: "active" }),
                }
              : {
                  exists: true,
                  id: ref.id,
                  data: () => ({
                    title: "Canonical Project",
                    description: "",
                    privacy: "private",
                    order: 0,
                    coOwnerIds,
                    createdAt: new Date("2026-08-20T00:00:00Z"),
                    lastActiveAt: new Date("2026-08-21T00:00:00Z"),
                  }),
                },
          create,
        }),
    );
    Object.defineProperty(adminDb, "collection", {
      configurable: true,
      value: collectionSpy,
    });
    Object.defineProperty(adminDb, "runTransaction", {
      configurable: true,
      value: runTransaction,
    });

    const issuance = {
      builderId: "co-owner",
      project: {
        id: "canonical-project",
        storageOwnerId: "storage-owner",
      },
      token: "token-project",
      expiresAt: new Date("2026-09-30T00:00:00Z"),
    };
    try {
      await expect(issueVouchToken(issuance)).resolves.toEqual({
        vouchId: "vouch-project",
      });
      expect(create).toHaveBeenCalledTimes(2);
      expect(create).toHaveBeenNthCalledWith(
        1,
        vouchRef,
        expect.objectContaining({
          builderId: "co-owner",
          projectId: "canonical-project",
        }),
      );

      create.mockClear();
      coOwnerIds = [];
      await expect(issueVouchToken(issuance)).resolves.toBeNull();
      expect(create).not.toHaveBeenCalled();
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

  it("covers the default Firestore adapters through a narrow in-memory collection seam", async () => {
    const vouchDocuments = [
      {
        id: "default-vouch",
        data: () => ({
          builderId: "builder-1",
          token: "token-1",
          createdAt: {
            toDate: () => new Date("2026-08-20T00:00:00Z"),
          },
          completedAt: {
            toDate: () => new Date("2026-08-21T00:00:00Z"),
          },
          authorName: "Witness",
          privateToken: "must-not-be-returned",
        }),
      },
      {
        id: "malformed-vouch",
        data: () => ({
          builderId: "builder-1",
          token: "token-broken",
          createdAt: { _seconds: 1, _nanoseconds: 2 },
          completedAt: { _seconds: 3, _nanoseconds: 4 },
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
    const transactionDelete = vi.fn();
    const runTransactionSpy = vi.fn(
      async (
        callback: (transaction: {
          getAll: (...refs: FakeTransactionReference[]) => Promise<
            Array<{
              exists: boolean;
              data: () => { completedAt: Date | null; vouchId?: string };
            }>
          >;
          get: (ref: FakeTransactionReference) => Promise<{
            exists: boolean;
            data: () => Record<string, unknown>;
          }>;
          update: (
            ref: FakeTransactionReference,
            data: FakeTransactionUpdate,
          ) => void;
          delete: (ref: FakeTransactionReference) => void;
        }) => Promise<FakeRedemptionResult>,
      ) =>
        callback({
          getAll: async (..._refs: FakeTransactionReference[]) => [
            {
              exists: true,
              data: () => ({
                builderId: "builder-1",
                token: "token-1",
                completedAt: null,
                vouchId: undefined,
              }),
            },
            {
              exists: true,
              data: () => ({
                builderId: "builder-1",
                completedAt: null,
                vouchId: "default-vouch",
                expiresAt: new Date("2099-01-01T00:00:00Z"),
              }),
            },
          ],
          get: async (ref: FakeTransactionReference) => {
            if (ref.collection === "builders") {
              return {
                exists: true,
                data: () => ({ status: "active" }),
              };
            }
            if (ref.collection === "vouchTokens") {
              return {
                exists: true,
                data: () => ({
                  builderId: "builder-1",
                  token: "token-1",
                  vouchId: "default-vouch",
                }),
              };
            }
            return {
              exists: true,
              data: () => ({
                builderId: "builder-1",
                token: "token-1",
                completedAt: null,
              }),
            };
          },
          update: (
            _ref: FakeTransactionReference,
            _data: FakeTransactionUpdate,
          ) => undefined,
          delete: transactionDelete,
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
      const publicVouches = await getVouchesForBuilder("builder-1");
      expect(publicVouches).toHaveLength(1);
      expect(publicVouches[0]?.createdAt).toBeInstanceOf(Date);
      expect(publicVouches[0]?.completedAt).toBeInstanceOf(Date);
      expect(publicVouches[0]).not.toHaveProperty("privateToken");
      await expect(getVouchByToken("token-1")).resolves.toMatchObject({
        id: "default-vouch",
        token: "token-1",
      });
      await expect(
        redeemVouch("token-1", "default-vouch", submission),
      ).resolves.toMatchObject({ ok: true });
      await expect(revokeVouchToken("builder-1", "token-1")).resolves.toEqual({
        ok: true,
      });
      expect(transactionDelete).toHaveBeenCalledWith({
        collection: "vouches",
        id: "default-vouch",
      });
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
