import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/builders/requestAuth", () => ({
  verifyBuilderSubject: vi.fn(),
}));

vi.mock("@/builders/service", () => ({
  getBuilder: vi.fn(),
  toClientSafeBuilder: vi.fn((value: Record<string, unknown>) => {
    const { shareToken: _shareToken, ...safe } = value;
    return safe;
  }),
}));

vi.mock("@/builders/deletion", () => ({
  beginAccountDeletion: vi.fn(),
  completeAccountDeletion: vi.fn(),
  deleteAccountData: vi.fn(),
  deleteEmailRecordsOf: vi.fn(),
  getAccountDeletionIntent: vi.fn(),
  AccountDeletionOwnershipError: class extends Error {
    readonly projectIds: string[];

    constructor(projectIds: string[]) {
      super("ownership transfer required");
      this.projectIds = projectIds;
    }
  },
}));

const networkMocks = vi.hoisted(() => ({
  mockRevokeAndLeaveNetworkIdentities: vi.fn(),
  preflight: vi.fn(),
  begin: vi.fn(),
  complete: vi.fn(),
  getIntent: vi.fn(),
  OwnershipError: class extends Error {
    readonly code = "NETWORK_IDENTITY_TRANSFER_REQUIRED";
    constructor(readonly blockers: readonly Record<string, unknown>[]) {
      super("transfer required");
    }
  },
}));

vi.mock("@/publicData/networkIdentityDeletion", () => ({
  revokeAndLeaveNetworkIdentities:
    networkMocks.mockRevokeAndLeaveNetworkIdentities,
  preflightNetworkIdentityDeletion: networkMocks.preflight,
  beginNetworkAccountDeletion: networkMocks.begin,
  completeNetworkAccountDeletion: networkMocks.complete,
  getNetworkAccountDeletionIntent: networkMocks.getIntent,
  NetworkIdentityDeletionOwnershipError: networkMocks.OwnershipError,
}));

const { mockDeleteUser, mockGetUser } = vi.hoisted(() => ({
  mockDeleteUser: vi.fn(),
  mockGetUser: vi.fn(),
}));

// Deletion also leaves the project record; an empty in-memory store holds nothing to leave.
const recordDb = await vi.hoisted(async () => {
  const { createFirestoreFixture } = await import("@/test/firestoreFixture");
  return createFirestoreFixture().db;
});
vi.mock("@/services/firebaseAdmin", () => ({
  adminAuth: { deleteUser: mockDeleteUser, getUser: mockGetUser },
  adminDb: recordDb,
}));

import { DELETE, GET } from "../route";

import {
  beginAccountDeletion,
  completeAccountDeletion,
  deleteAccountData,
  deleteEmailRecordsOf,
  getAccountDeletionIntent,
} from "@/builders/deletion";
import { AccountDeletionOwnershipError } from "@/builders/deletion";
import { verifyBuilderSubject } from "@/builders/requestAuth";
import { getBuilder, toClientSafeBuilder } from "@/builders/service";
import { logger } from "@/utils/logger";

const decoded = {
  uid: "builder-1",
  email: "builder@example.com",
  authTime: Math.floor(Date.now() / 1000),
};
const builder = { uid: decoded.uid, handle: "builder-one" };

function makeRequest(confirm?: string): Request {
  return new Request("http://localhost/api/builder/me", {
    method: "DELETE",
    headers: confirm ? { "X-Confirm-Delete": confirm } : undefined,
  });
}

describe("DELETE /api/builder/me", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(verifyBuilderSubject).mockResolvedValue(decoded as never);
    vi.mocked(getBuilder).mockResolvedValue(builder as never);
    vi.mocked(beginAccountDeletion).mockImplementation(
      async (uid, confirmedHandle) => ({ uid, confirmedHandle }),
    );
    vi.mocked(getAccountDeletionIntent).mockResolvedValue(null);
    vi.mocked(completeAccountDeletion).mockResolvedValue(undefined);
    vi.mocked(deleteAccountData).mockResolvedValue({
      firestoreDocumentsDeleted: 12,
    });
    networkMocks.preflight.mockResolvedValue({
      subjectId: decoded.uid,
      checkedAt: "2026-09-02T12:00:00.000Z",
      grants: [],
      participants: [],
    });
    networkMocks.getIntent.mockResolvedValue(null);
    networkMocks.begin.mockResolvedValue({
      uid: decoded.uid,
      requestedAt: "2026-09-02T12:00:00.000Z",
    });
    networkMocks.complete.mockResolvedValue(undefined);
    networkMocks.mockRevokeAndLeaveNetworkIdentities.mockResolvedValue({
      grantsDeleted: 0,
      participantsDeleted: 0,
      aggregatesRevised: 0,
      entriesAnonymized: 0,
    });
    vi.mocked(deleteEmailRecordsOf).mockResolvedValue(0);
    mockGetUser.mockResolvedValue({ email: decoded.email });
    mockDeleteUser.mockResolvedValue(undefined);
  });

  it("requires authentication before reading or deleting account data", async () => {
    vi.mocked(verifyBuilderSubject).mockResolvedValue(null);

    const response = await DELETE(makeRequest("builder-one"));

    expect(response.status).toBe(401);
    expect(vi.mocked(getBuilder)).not.toHaveBeenCalled();
    expect(vi.mocked(deleteAccountData)).not.toHaveBeenCalled();
    expect(mockDeleteUser).not.toHaveBeenCalled();
  });

  it("requires a sign-in within the last five minutes", async () => {
    // SAFETY: DELETE reads only uid and authTime from the subject before refusing a stale sign-in.
    vi.mocked(verifyBuilderSubject).mockResolvedValue({
      ...decoded,
      authTime: Math.floor(Date.now() / 1000) - 6 * 60,
    } as never);

    const response = await DELETE(makeRequest("builder-one"));

    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({
      code: "RECENT_AUTH_REQUIRED",
    });
    expect(vi.mocked(deleteAccountData)).not.toHaveBeenCalled();
    expect(mockDeleteUser).not.toHaveBeenCalled();
  });

  it("requires the account handle as an explicit deletion confirmation", async () => {
    const response = await DELETE(makeRequest("wrong-handle"));

    expect(response.status).toBe(400);
    expect(vi.mocked(deleteAccountData)).not.toHaveBeenCalled();
    expect(mockDeleteUser).not.toHaveBeenCalled();
  });

  it("deletes Firestore account data completely before deleting Auth", async () => {
    const response = await DELETE(makeRequest("builder-one"));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ success: true });
    expect(vi.mocked(deleteAccountData)).toHaveBeenCalledWith(
      "builder-1",
      "builder-one",
    );
    expect(
      networkMocks.mockRevokeAndLeaveNetworkIdentities,
    ).toHaveBeenCalledWith(
      "builder-1",
      expect.objectContaining({
        plan: expect.objectContaining({ subjectId: "builder-1" }),
      }),
    );
    expect(mockDeleteUser).toHaveBeenCalledWith("builder-1");
    expect(
      vi.mocked(deleteAccountData).mock.invocationCallOrder[0],
    ).toBeLessThan(mockDeleteUser.mock.invocationCallOrder[0]!);
    expect(completeAccountDeletion).toHaveBeenCalledWith("builder-1");
  });

  it("deletes what the address signed up for while Auth still knows it, and logs no identity", async () => {
    const info = vi.spyOn(logger, "info").mockImplementation(() => undefined);
    const response = await DELETE(makeRequest("builder-one"));

    expect(response.status).toBe(200);
    expect(vi.mocked(deleteEmailRecordsOf)).toHaveBeenCalledWith(
      expect.anything(),
      "builder@example.com",
      "builder-1",
    );
    expect(
      vi.mocked(deleteEmailRecordsOf).mock.invocationCallOrder[0],
    ).toBeLessThan(mockDeleteUser.mock.invocationCallOrder[0]!);
    const logged = JSON.stringify(info.mock.calls);
    info.mockRestore();
    expect(logged).toContain("Account deleted");
    expect(logged).not.toContain("builder-1");
    expect(logged).not.toContain("builder-one");
    expect(logged).not.toContain("builder@example.com");
  });

  it("still deletes when Auth already forgot the address", async () => {
    mockGetUser.mockRejectedValueOnce({ code: "auth/user-not-found" });

    const response = await DELETE(makeRequest("builder-one"));

    expect(response.status).toBe(200);
    expect(vi.mocked(deleteEmailRecordsOf)).toHaveBeenCalledWith(
      expect.anything(),
      null,
      "builder-1",
    );
  });

  it("does not delete Auth or claim success when Firestore cleanup fails", async () => {
    vi.mocked(deleteAccountData).mockRejectedValueOnce(
      new Error("batch commit failed"),
    );

    const response = await DELETE(makeRequest("builder-one"));

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({
      error: "Unable to delete your account. Try again.",
    });
    expect(mockDeleteUser).not.toHaveBeenCalled();
  });

  it("is idempotent when Auth was already removed after Firestore cleanup", async () => {
    mockDeleteUser.mockRejectedValueOnce({ code: "auth/user-not-found" });

    const response = await DELETE(makeRequest("builder-one"));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ success: true });
    expect(completeAccountDeletion).toHaveBeenCalledWith("builder-1");
  });

  it("does not let an arbitrary missing-Builder account start deletion", async () => {
    vi.mocked(getBuilder).mockResolvedValueOnce(null);

    const response = await DELETE(makeRequest("builder-one"));

    expect(response.status).toBe(404);
    expect(deleteAccountData).not.toHaveBeenCalled();
    expect(mockDeleteUser).not.toHaveBeenCalled();
  });

  it("resumes from the durable intent after an Auth deletion failure", async () => {
    vi.mocked(getBuilder)
      .mockResolvedValueOnce(builder as never)
      .mockResolvedValueOnce(null);
    vi.mocked(getAccountDeletionIntent).mockResolvedValue({
      uid: "builder-1",
      confirmedHandle: "builder-one",
    });
    mockDeleteUser
      .mockRejectedValueOnce(new Error("Auth temporarily unavailable"))
      .mockResolvedValueOnce(undefined);

    const failed = await DELETE(makeRequest("builder-one"));
    const retried = await DELETE(makeRequest("builder-one"));

    expect(failed.status).toBe(500);
    expect(retried.status).toBe(200);
    expect(beginAccountDeletion).toHaveBeenCalledTimes(1);
    expect(deleteAccountData).toHaveBeenCalledTimes(2);
    expect(mockDeleteUser).toHaveBeenCalledTimes(2);
    expect(completeAccountDeletion).toHaveBeenCalledTimes(1);
  });

  it("resumes all cleanup after a partial Firestore batch failure", async () => {
    vi.mocked(getBuilder)
      .mockResolvedValueOnce(builder as never)
      .mockResolvedValueOnce(null);
    vi.mocked(getAccountDeletionIntent).mockResolvedValue({
      uid: "builder-1",
      confirmedHandle: "builder-one",
    });
    vi.mocked(deleteAccountData)
      .mockRejectedValueOnce(new Error("second batch failed"))
      .mockResolvedValueOnce({
        firestoreDocumentsDeleted: 12,
        storageFilesDeleted: 0,
      });

    const failed = await DELETE(makeRequest("builder-one"));
    const retried = await DELETE(makeRequest("builder-one"));

    expect(failed.status).toBe(500);
    expect(retried.status).toBe(200);
    expect(deleteAccountData).toHaveBeenCalledTimes(2);
    expect(mockDeleteUser).toHaveBeenCalledTimes(1);
    expect(completeAccountDeletion).toHaveBeenCalledTimes(1);
  });

  it("leaves deletion unstarted until co-owners are removed, then permits retry", async () => {
    vi.mocked(beginAccountDeletion).mockRejectedValueOnce(
      new AccountDeletionOwnershipError(["shared-project"]),
    );

    const blocked = await DELETE(makeRequest("builder-one"));
    const retried = await DELETE(makeRequest("builder-one"));

    expect(blocked.status).toBe(409);
    await expect(blocked.json()).resolves.toEqual({
      error:
        "Remove all co-owners from these Projects before deleting your account.",
      code: "ACCOUNT_DELETION_SHARED_PROJECTS",
      projectIds: ["shared-project"],
    });
    expect(retried.status).toBe(200);
    expect(beginAccountDeletion).toHaveBeenCalledTimes(2);
    expect(deleteAccountData).toHaveBeenCalledTimes(1);
    expect(mockDeleteUser).toHaveBeenCalledTimes(1);
  });

  it("does not start Builder or network deletion when aggregate authority must transfer", async () => {
    const blockers = [
      {
        code: "cohort-convener-transfer-required",
        resourceType: "cohort",
        resourceId: "cohort-1",
        currentRole: "convener",
        requiredRole: "convener",
      },
    ];
    networkMocks.preflight.mockRejectedValueOnce(
      new networkMocks.OwnershipError(blockers),
    );

    const response = await DELETE(makeRequest("builder-one"));

    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toEqual({
      error: "Transfer resource authority before deleting your account.",
      code: "NETWORK_IDENTITY_TRANSFER_REQUIRED",
      blockers,
    });
    expect(beginAccountDeletion).not.toHaveBeenCalled();
    expect(networkMocks.begin).not.toHaveBeenCalled();
    expect(deleteAccountData).not.toHaveBeenCalled();
    expect(mockDeleteUser).not.toHaveBeenCalled();
  });
});

describe("GET /api/builder/me", () => {
  it("returns the explicit client-safe builder projection", async () => {
    vi.mocked(verifyBuilderSubject).mockResolvedValue(decoded as never);
    vi.mocked(getBuilder).mockResolvedValue({
      ...builder,
      shareToken: "profile-access-secret",
    } as never);

    const response = await GET(makeRequest());

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ builder });
    expect(toClientSafeBuilder).toHaveBeenCalledOnce();
  });
});
