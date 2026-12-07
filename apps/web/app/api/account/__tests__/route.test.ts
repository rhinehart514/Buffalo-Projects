// oxlint-disable anti-slop/no-module-mocking -- SAFETY: This route contract test isolates authentication, persistence, and account-lifecycle boundaries; those owners are tested separately.
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  verifyNetworkSubject: vi.fn(),
  beginNetworkAccountDeletion: vi.fn(),
  completeNetworkAccountDeletion: vi.fn(),
  getNetworkAccountDeletionIntent: vi.fn(),
  preflightNetworkIdentityDeletion: vi.fn(),
  revokeAndLeaveNetworkIdentities: vi.fn(),
  beginAccountDeletion: vi.fn(),
  completeAccountDeletion: vi.fn(),
  deleteAccountData: vi.fn(),
  getAccountDeletionIntent: vi.fn(),
  getBuilder: vi.fn(),
  deleteUser: vi.fn(),
  logger: { error: vi.fn(), info: vi.fn() },
  OwnershipError: class extends Error {
    readonly projectIds: string[];

    constructor(projectIds: string[]) {
      super("shared Projects");
      this.projectIds = projectIds;
    }
  },
  NetworkOwnershipError: class extends Error {
    readonly code = "NETWORK_IDENTITY_TRANSFER_REQUIRED";
    constructor(readonly blockers: readonly Record<string, unknown>[]) {
      super("transfer required");
    }
  },
}));

vi.mock("@/lib/http/networkAuth", () => ({
  verifyNetworkSubject: mocks.verifyNetworkSubject,
}));

vi.mock("@/publicData/networkIdentityDeletion", () => ({
  beginNetworkAccountDeletion: mocks.beginNetworkAccountDeletion,
  completeNetworkAccountDeletion: mocks.completeNetworkAccountDeletion,
  getNetworkAccountDeletionIntent: mocks.getNetworkAccountDeletionIntent,
  NetworkIdentityDeletionError: class extends Error {},
  NetworkIdentityDeletionOwnershipError: mocks.NetworkOwnershipError,
  preflightNetworkIdentityDeletion: mocks.preflightNetworkIdentityDeletion,
  revokeAndLeaveNetworkIdentities: mocks.revokeAndLeaveNetworkIdentities,
}));

vi.mock("@/builders/deletion", () => ({
  AccountDeletionOwnershipError: mocks.OwnershipError,
  beginAccountDeletion: mocks.beginAccountDeletion,
  completeAccountDeletion: mocks.completeAccountDeletion,
  deleteAccountData: mocks.deleteAccountData,
  getAccountDeletionIntent: mocks.getAccountDeletionIntent,
}));

vi.mock("@/builders/service", () => ({ getBuilder: mocks.getBuilder }));
// Deletion also leaves the project record; an empty in-memory store holds nothing to leave.
const recordDb = await vi.hoisted(async () => {
  const { createFirestoreFixture } = await import("@/test/firestoreFixture");
  return createFirestoreFixture().db;
});
vi.mock("@/services/firebaseAdmin", () => ({
  adminAuth: { deleteUser: mocks.deleteUser },
  adminDb: recordDb,
}));
vi.mock("@/utils/logger", () => ({ logger: mocks.logger }));

import {
  ACCOUNT_DELETION_CONFIRMATION,
  deleteAccount,
  getAccount,
} from "../handler";

const subject = {
  uid: "person-1",
  email: "person@example.org",
  emailVerified: true,
  authTime: Math.floor(Date.now() / 1000),
};

function makeRequest(confirmation?: string): Request {
  return new Request("http://localhost/api/account", {
    method: "DELETE",
    headers: confirmation ? { "X-Confirm-Delete": confirmation } : undefined,
  });
}

describe("general account deletion", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.verifyNetworkSubject.mockResolvedValue(subject);
    mocks.beginNetworkAccountDeletion.mockResolvedValue({
      uid: subject.uid,
      requestedAt: "2026-09-02T12:00:00.000Z",
    });
    mocks.completeNetworkAccountDeletion.mockResolvedValue(undefined);
    mocks.getNetworkAccountDeletionIntent.mockResolvedValue(null);
    mocks.preflightNetworkIdentityDeletion.mockResolvedValue({
      subjectId: subject.uid,
      checkedAt: "2026-09-02T12:00:00.000Z",
      grants: [],
      participants: [],
    });
    mocks.revokeAndLeaveNetworkIdentities.mockResolvedValue({
      grantsRevoked: 2,
      participantsLeft: 1,
    });
    mocks.getBuilder.mockResolvedValue(null);
    mocks.getAccountDeletionIntent.mockResolvedValue(null);
    mocks.deleteAccountData.mockResolvedValue({
      firestoreDocumentsDeleted: 4,
      storageFilesDeleted: 0,
    });
    mocks.completeAccountDeletion.mockResolvedValue(undefined);
    mocks.deleteUser.mockResolvedValue(undefined);
  });

  it("requires a recent sign-in before deleting", async () => {
    mocks.verifyNetworkSubject.mockResolvedValueOnce({
      ...subject,
      authTime: Math.floor(Date.now() / 1000) - 10 * 60,
    });
    const response = await deleteAccount(
      makeRequest(ACCOUNT_DELETION_CONFIRMATION),
    );
    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({
      code: "RECENT_AUTH_REQUIRED",
    });
    expect(mocks.preflightNetworkIdentityDeletion).not.toHaveBeenCalled();
    expect(mocks.deleteUser).not.toHaveBeenCalled();

    mocks.verifyNetworkSubject.mockResolvedValueOnce({
      uid: subject.uid,
      email: subject.email,
      emailVerified: true,
    });
    const missing = await deleteAccount(
      makeRequest(ACCOUNT_DELETION_CONFIRMATION),
    );
    expect(missing.status).toBe(401);
  });

  it("requires authentication and an explicit confirmation phrase", async () => {
    mocks.verifyNetworkSubject.mockResolvedValueOnce(null);
    expect(
      (await deleteAccount(makeRequest(ACCOUNT_DELETION_CONFIRMATION))).status,
    ).toBe(401);

    const response = await deleteAccount(makeRequest("delete everything"));
    expect(response.status).toBe(400);
    expect(mocks.beginNetworkAccountDeletion).not.toHaveBeenCalled();
  });

  it("supports network-only accounts without creating or requiring a Builder", async () => {
    const response = await deleteAccount(
      makeRequest(ACCOUNT_DELETION_CONFIRMATION),
    );

    expect(response.status).toBe(200);
    expect(mocks.beginAccountDeletion).not.toHaveBeenCalled();
    expect(mocks.revokeAndLeaveNetworkIdentities).toHaveBeenCalledWith(
      subject.uid,
      {
        now: "2026-09-02T12:00:00.000Z",
        plan: expect.objectContaining({ subjectId: subject.uid }),
      },
    );
    expect(
      mocks.revokeAndLeaveNetworkIdentities.mock.invocationCallOrder[0],
    ).toBeLessThan(mocks.deleteAccountData.mock.invocationCallOrder[0]!);
    expect(mocks.deleteAccountData.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.deleteUser.mock.invocationCallOrder[0]!,
    );
    expect(mocks.completeNetworkAccountDeletion).toHaveBeenCalledWith(
      subject.uid,
    );
  });

  it("returns structured authority blockers without starting either deletion marker", async () => {
    const blockers = [
      {
        code: "organization-owner-transfer-required",
        resourceType: "organization",
        resourceId: "org-1",
        currentRole: "owner",
        requiredRole: "owner",
      },
    ];
    mocks.preflightNetworkIdentityDeletion.mockRejectedValueOnce(
      new mocks.NetworkOwnershipError(blockers),
    );

    const response = await deleteAccount(
      makeRequest(ACCOUNT_DELETION_CONFIRMATION),
    );

    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toEqual({
      error: "Transfer resource authority before deleting your account.",
      code: "NETWORK_IDENTITY_TRANSFER_REQUIRED",
      blockers,
    });
    expect(mocks.beginNetworkAccountDeletion).not.toHaveBeenCalled();
    expect(mocks.beginAccountDeletion).not.toHaveBeenCalled();
    expect(mocks.revokeAndLeaveNetworkIdentities).not.toHaveBeenCalled();
    expect(mocks.deleteUser).not.toHaveBeenCalled();
  });

  it("keeps the legacy Builder ownership barrier when a Builder exists", async () => {
    mocks.getBuilder.mockResolvedValue({
      uid: subject.uid,
      handle: "builder-one",
    });
    mocks.beginAccountDeletion.mockRejectedValueOnce(
      new mocks.OwnershipError(["project-1"]),
    );

    const response = await deleteAccount(
      makeRequest(ACCOUNT_DELETION_CONFIRMATION),
    );

    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toEqual({
      error:
        "Remove all co-owners from your shared Projects before deleting your account.",
      code: "ACCOUNT_DELETION_SHARED_PROJECTS",
      projectIds: ["project-1"],
    });
    expect(mocks.revokeAndLeaveNetworkIdentities).not.toHaveBeenCalled();
    expect(mocks.deleteUser).not.toHaveBeenCalled();
  });

  it("leaves the marker for a retry when Auth is temporarily unavailable", async () => {
    mocks.deleteUser
      .mockRejectedValueOnce(new Error("temporarily unavailable"))
      .mockResolvedValueOnce(undefined);

    const first = await deleteAccount(
      makeRequest(ACCOUNT_DELETION_CONFIRMATION),
    );
    const second = await deleteAccount(
      makeRequest(ACCOUNT_DELETION_CONFIRMATION),
    );

    expect(first.status).toBe(500);
    expect(second.status).toBe(200);
    expect(mocks.beginNetworkAccountDeletion).toHaveBeenCalledTimes(2);
    expect(mocks.revokeAndLeaveNetworkIdentities).toHaveBeenCalledTimes(2);
    expect(mocks.completeNetworkAccountDeletion).toHaveBeenCalledTimes(1);
  });

  it("reports pending cleanup without exposing the Firebase subject id", async () => {
    mocks.getNetworkAccountDeletionIntent.mockResolvedValue({
      uid: subject.uid,
      requestedAt: "2026-09-02T12:00:00.000Z",
    });
    const response = await getAccount(
      new Request("http://localhost/api/account"),
    );
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(body).toEqual({
      account: {
        email: subject.email,
        emailVerified: true,
        deletionPending: true,
      },
    });
    expect(JSON.stringify(body)).not.toContain(subject.uid);
  });
});
