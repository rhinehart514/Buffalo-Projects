import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  fieldValue,
  updateUserMock,
  revokeRefreshTokensMock,
  runTransactionMock,
  setBuilder,
  getBuilderData,
  failNextCommit,
  setTransactionReads,
  order,
} = vi.hoisted(() => {
  const DELETE = Symbol("delete");
  const _order: string[] = [];
  let builderExists = true;
  let builderData: Record<string, unknown> = { status: "active" };
  let shouldFailNextCommit = false;
  let transactionReads: Record<string, unknown>[] = [];
  const ref = { id: "builder-1" };

  const _runTransactionMock = vi.fn(
    async <T>(
      callback: (transaction: {
        get: () => Promise<{
          exists: boolean;
          data: () => Record<string, unknown>;
        }>;
        update: (_ref: unknown, data: Record<string, unknown>) => void;
      }) => Promise<T>,
    ): Promise<T> => {
      const updates: Record<string, unknown>[] = [];
      const readData = transactionReads.shift() ?? builderData;
      const result = await callback({
        get: async () => ({
          exists: builderExists,
          data: () => readData,
        }),
        update: (_target, data) => {
          _order.push("firestore:update");
          updates.push(data);
        },
      });
      if (shouldFailNextCommit) {
        shouldFailNextCommit = false;
        throw new Error("injected Firestore commit failure");
      }
      for (const update of updates) {
        for (const [key, value] of Object.entries(update)) {
          if (value === DELETE) {
            delete builderData[key];
          } else {
            builderData[key] = value;
          }
        }
      }
      return result;
    },
  );

  const _updateUserMock = vi.fn(async (_uid: string, data: unknown) => {
    _order.push(
      (data as { disabled: boolean }).disabled ? "auth:disable" : "auth:enable",
    );
  });
  const _revokeRefreshTokensMock = vi.fn(async () => {
    _order.push("auth:revoke");
  });

  return {
    fieldValue: {
      serverTimestamp: () => "SERVER_TIMESTAMP",
      delete: () => DELETE,
    },
    updateUserMock: _updateUserMock,
    revokeRefreshTokensMock: _revokeRefreshTokensMock,
    runTransactionMock: _runTransactionMock,
    setBuilder: (
      data: Record<string, unknown>,
      options: { exists?: boolean } = {},
    ) => {
      builderExists = options.exists ?? true;
      builderData = { ...data };
    },
    getBuilderData: () => builderData,
    failNextCommit: () => {
      shouldFailNextCommit = true;
    },
    setTransactionReads: (reads: Record<string, unknown>[]) => {
      transactionReads = reads.map((read) => ({ ...read }));
    },
    order: _order,
    ref,
  };
});

vi.mock("firebase-admin/firestore", () => ({ FieldValue: fieldValue }));
vi.mock("@/services/firebaseAdmin", () => ({
  adminAuth: {
    updateUser: updateUserMock,
    revokeRefreshTokens: revokeRefreshTokensMock,
  },
  adminDb: {
    collection: vi.fn(() => ({ doc: vi.fn(() => ({ id: "builder-1" })) })),
    runTransaction: runTransactionMock,
  },
}));

import {
  BuilderAccountLifecycleError,
  reactivateBuilderAccount,
  softDeleteBuilderAccount,
  suspendBuilderAccount,
} from "../builderAccountLifecycleService";

describe("Builder account lifecycle", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    order.length = 0;
    setBuilder({
      status: "active",
      apiKeyHash: "credential",
      apiKeyExpiresAt: "2099-01-01T00:00:00.000Z",
    });
    setTransactionReads([]);
    updateUserMock.mockImplementation(async (_uid, data) => {
      order.push(data.disabled ? "auth:disable" : "auth:enable");
    });
    revokeRefreshTokensMock.mockImplementation(async () => {
      order.push("auth:revoke");
    });
  });

  it("commits suspension before disabling Auth and revokes credentials", async () => {
    await suspendBuilderAccount("builder-1", "admin-1");

    expect(getBuilderData()).toMatchObject({
      status: "suspended",
      suspendedBy: "admin-1",
    });
    expect(getBuilderData()).not.toHaveProperty("apiKeyHash");
    expect(getBuilderData()).not.toHaveProperty("apiKeyExpiresAt");
    expect(order).toEqual(["firestore:update", "auth:disable", "auth:revoke"]);
  });

  it("does not touch Auth when the fail-closed suspension commit fails", async () => {
    failNextCommit();

    await expect(suspendBuilderAccount("builder-1", "admin-1")).rejects.toThrow(
      "injected Firestore commit failure",
    );
    expect(getBuilderData()).toMatchObject({ status: "active" });
    expect(updateUserMock).not.toHaveBeenCalled();
    expect(revokeRefreshTokensMock).not.toHaveBeenCalled();
  });

  it.each(["deleted", "deleting", "disabled", "active"])(
    "never reactivates a %s Builder",
    async (status) => {
      setBuilder({ status });

      await expect(
        reactivateBuilderAccount("builder-1"),
      ).rejects.toBeInstanceOf(BuilderAccountLifecycleError);
      expect(updateUserMock).not.toHaveBeenCalled();
    },
  );

  it("compensates Auth when deletion wins the reactivation race", async () => {
    setBuilder({ status: "suspended" });
    setTransactionReads([{ status: "suspended" }, { status: "deleting" }]);

    await expect(reactivateBuilderAccount("builder-1")).rejects.toThrow(
      "cannot transition from deleting to active",
    );
    expect(updateUserMock).toHaveBeenNthCalledWith(1, "builder-1", {
      disabled: false,
    });
    expect(updateUserMock).toHaveBeenNthCalledWith(2, "builder-1", {
      disabled: true,
    });
    expect(revokeRefreshTokensMock).toHaveBeenCalledWith("builder-1");
  });

  it("commits soft deletion before Auth and can retry a partial Auth failure", async () => {
    updateUserMock.mockRejectedValueOnce(new Error("transient Auth failure"));

    await expect(
      softDeleteBuilderAccount("builder-1", "admin-1"),
    ).rejects.toThrow("transient Auth failure");
    expect(getBuilderData()).toMatchObject({ status: "deleted" });
    expect(getBuilderData()).not.toHaveProperty("apiKeyHash");
    expect(getBuilderData()).not.toHaveProperty("apiKeyExpiresAt");

    await expect(
      softDeleteBuilderAccount("builder-1", "admin-1"),
    ).resolves.toBeUndefined();
    expect(updateUserMock).toHaveBeenLastCalledWith("builder-1", {
      disabled: true,
    });
    expect(revokeRefreshTokensMock).toHaveBeenCalledWith("builder-1");
  });

  it("does not disable Auth when the soft-delete commit fails", async () => {
    failNextCommit();

    await expect(
      softDeleteBuilderAccount("builder-1", "admin-1"),
    ).rejects.toThrow("injected Firestore commit failure");
    expect(getBuilderData()).toMatchObject({ status: "active" });
    expect(updateUserMock).not.toHaveBeenCalled();
  });

  it("rejects a soft-delete takeover while owner deletion is in progress", async () => {
    setBuilder({ status: "deleting" });

    await expect(
      softDeleteBuilderAccount("builder-1", "admin-1"),
    ).rejects.toThrow("cannot transition from deleting to deleted");
    expect(updateUserMock).not.toHaveBeenCalled();
  });
});
