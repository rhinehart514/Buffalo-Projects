import { describe, it, expect, vi, beforeEach } from "vitest";

// ── Hoisted mocks ────────────────────────────────────────────────────
const {
  mockFieldValue,
  mockDocRef,
  mockBatch,
  mockTransaction,
  runTransactionSpy,
  collectionSpy,
  collectionGroupSpy,
  whereSpy,
  orderBySpy,
  setSnap,
  setDocSnap,
  resetDocGet,
} = vi.hoisted(() => {
  const _mockFieldValue = {
    serverTimestamp: () => "SERVER_TIMESTAMP",
    arrayUnion: (...args: unknown[]) => ({ _arrayUnion: args }),
    arrayRemove: (...args: unknown[]) => ({ _arrayRemove: args }),
    delete: () => ({ _delete: true }),
  };

  let _docSnap: any = { exists: false, data: () => ({}) };
  const _defaultDocGet = async () => _docSnap;

  const _mockDocRef: Record<string, any> = {
    id: "mock-doc-id",
    get: _defaultDocGet,
    set: vi.fn(async () => {}),
    update: vi.fn(async () => {}),
    delete: vi.fn(async () => {}),
  };

  const _mockBatch = {
    update: vi.fn(),
    commit: vi.fn(async () => {}),
  };

  const _mockTransaction = {
    get: vi.fn(
      async <T>(ref: { get: () => Promise<T> }): Promise<T> => ref.get(),
    ),
    update: vi.fn(),
    delete: vi.fn(),
  };
  const _runTransactionSpy = vi.fn(
    async <T>(
      callback: (transaction: typeof _mockTransaction) => T | Promise<T>,
    ): Promise<T> => callback(_mockTransaction),
  );

  // Shared mutable snap that get() returns — tests set this via setSnap
  let _snap: any = { docs: [], empty: true };

  // Chainable query for subcollections (projects)
  const _subQ: Record<string, any> = {};

  const _whereSpy = vi.fn((..._args: any[]) => _subQ);
  const _orderBySpy = vi.fn((..._args: any[]) => _subQ);
  const _limitSpy = vi.fn((..._args: any[]) => _subQ);

  _subQ.where = _whereSpy;
  _subQ.orderBy = _orderBySpy;
  _subQ.limit = _limitSpy;
  _subQ.get = async () => _snap;
  _subQ.doc = (..._args: any[]) => _mockDocRef;

  // Builder doc ref (for .doc(builderId) which has .collection("projects"))
  const _mockBuilderDocRef: Record<string, any> = {
    id: "mock-builder-id",
    get: async () => ({
      exists: true,
      data: () => ({ displayName: "Test User" }),
    }),
    collection: (..._args: any[]) => _subQ,
  };

  // Top-level query for invites/builders collection
  const _topQ: Record<string, any> = {
    where: _whereSpy,
    orderBy: _orderBySpy,
    limit: _limitSpy,
    get: async () => _snap,
    doc: (..._args: any[]) => _mockBuilderDocRef,
  };

  // Direct doc access also uses _mockDocRef
  _topQ.doc = (..._args: any[]) => _mockDocRef;

  const _collectionSpy = vi.fn((name: string) => {
    // For "builders" collection, return the builder-aware query
    if (name === "builders") {
      return {
        doc: (..._args: any[]) => _mockBuilderDocRef,
      };
    }
    // For "project_invites" collection, return the invite query
    return _topQ;
  });
  const _collectionGroupSpy = vi.fn((..._args: any[]) => _subQ);

  return {
    mockFieldValue: _mockFieldValue,
    mockDocRef: _mockDocRef,
    mockBatch: _mockBatch,
    mockTransaction: _mockTransaction,
    runTransactionSpy: _runTransactionSpy,
    collectionSpy: _collectionSpy,
    collectionGroupSpy: _collectionGroupSpy,
    whereSpy: _whereSpy,
    orderBySpy: _orderBySpy,
    limitSpy: _limitSpy,
    setSnap: (s: any) => {
      _snap = s;
    },
    setDocSnap: (s: any) => {
      _docSnap = s;
    },
    resetDocGet: () => {
      _mockDocRef.get = _defaultDocGet;
    },
  };
});

vi.mock("firebase-admin/firestore", () => ({
  FieldValue: mockFieldValue,
}));

vi.mock("@/services/firebaseAdmin", () => ({
  adminDb: {
    collection: collectionSpy,
    collectionGroup: collectionGroupSpy,
    batch: () => mockBatch,
    runTransaction: runTransactionSpy,
  },
}));

vi.mock("@/services/inviteAnalyticsService", () => ({
  trackInviteEvent: vi.fn(),
}));

vi.mock("@/utils/env", () => ({
  getEmailConfig: () => ({ provider: "none" }),
  getSiteUrl: () => "https://buffaloproject.com",
  isEmailConfigured: () => false,
}));

vi.mock("@/utils/logger", () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock("nanoid", () => ({
  nanoid: () => "test-token-21-chars-ok",
}));

// ── Import under test ────────────────────────────────────────────────
import {
  createEmailInvite,
  createLinkInvite,
  getInviteByToken,
  getInviteById,
  acceptInvite,
  declineInvite,
  listProjectInvites,
  listPendingInvitesForUser,
  revokeInvite,
  removeCoOwner,
} from "../projectInviteService";

// ── Helpers ──────────────────────────────────────────────────────────
function makeDocSnap(id: string, data: Record<string, any>) {
  return {
    id,
    exists: true,
    data: () => data,
    ref: {
      parent: {
        parent: { id: "owner-builder-id" },
      },
    },
  };
}

function makePendingInvite(overrides: Record<string, any> = {}) {
  return {
    projectId: "project-1",
    ownerId: "owner-1",
    inviterId: "inviter-1",
    inviteeEmail: "test@example.com",
    inviteToken: "test-token",
    role: "developer",
    status: "pending",
    createdAt: { toDate: () => new Date() },
    ...overrides,
  };
}

function useSerializedInviteTransactions() {
  let inviteExists = true;
  let storedStatus = "pending";
  let transactionQueue: Promise<unknown> = Promise.resolve();

  runTransactionSpy.mockImplementation((callback) => {
    const operation = transactionQueue.then(async () => {
      let readCount = 0;
      const writes: Record<string, unknown>[] = [];
      const transaction = {
        get: vi.fn(async () => {
          readCount += 1;
          if (readCount === 1) {
            return {
              exists: inviteExists,
              id: "invite-1",
              data: () =>
                makePendingInvite({
                  ownerId: "owner-1",
                  status: storedStatus,
                }),
            };
          }

          return {
            exists: true,
            id: "project-1",
            data: () => ({ collaborators: [] }),
          };
        }),
        update: vi.fn(
          (_ref: unknown, data: Record<string, unknown>) =>
            void writes.push(data),
        ),
        delete: vi.fn(() => {
          inviteExists = false;
        }),
      };

      const result = await callback(transaction);
      for (const write of writes) {
        if (typeof write["status"] === "string") {
          storedStatus = write["status"];
        }
      }
      return result;
    });

    transactionQueue = operation.then(
      () => undefined,
      () => undefined,
    );
    return operation;
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  runTransactionSpy.mockImplementation(async (callback) =>
    callback(mockTransaction),
  );
  setSnap({ docs: [], empty: true });
  setDocSnap({ exists: false, data: () => ({}) });
  resetDocGet();
});

// =====================================================================
// createEmailInvite
// =====================================================================
describe("createEmailInvite", () => {
  it("creates an invite with correct data", async () => {
    const result = await createEmailInvite(
      "project-1",
      "owner-1",
      "inviter-1",
      "developer",
      "Test@Example.com",
    );

    expect(result).toMatchObject({
      projectId: "project-1",
      inviterId: "inviter-1",
      inviteeEmail: "test@example.com", // lowercased and trimmed
      inviteToken: "test-token-21-chars-ok",
      role: "developer",
      status: "pending",
    });
    expect(result.id).toBeDefined();
    expect(mockDocRef.set).toHaveBeenCalledWith(
      expect.objectContaining({
        projectId: "project-1",
        ownerId: "owner-1",
        inviterId: "inviter-1",
        inviteeEmail: "test@example.com",
        role: "developer",
        status: "pending",
      }),
    );
  });

  it("normalizes email to lowercase", async () => {
    const result = await createEmailInvite(
      "project-1",
      "owner-1",
      "inviter-1",
      "lead",
      "  TEST@EXAMPLE.COM  ",
    );

    expect(result.inviteeEmail).toBe("test@example.com");
  });
});

// =====================================================================
// createLinkInvite
// =====================================================================
describe("createLinkInvite", () => {
  it("creates a link invite and returns invite URL", async () => {
    const result = await createLinkInvite(
      "project-2",
      "owner-2",
      "inviter-2",
      "designer",
    );

    expect(result.invite).toMatchObject({
      projectId: "project-2",
      inviterId: "inviter-2",
      role: "designer",
      status: "pending",
    });
    expect(result.inviteUrl).toBe(
      "https://buffaloproject.com/invite/test-token-21-chars-ok",
    );
    expect(result.invite.inviteeEmail).toBeUndefined();
  });
});

// =====================================================================
// getInviteByToken
// =====================================================================
describe("getInviteByToken", () => {
  it("returns null when no invite found", async () => {
    setSnap({ docs: [], empty: true });

    const result = await getInviteByToken("nonexistent-token");

    expect(result).toBeNull();
    expect(whereSpy).toHaveBeenCalledWith(
      "inviteToken",
      "==",
      "nonexistent-token",
    );
  });

  it("returns invite when found", async () => {
    const inviteData = makePendingInvite();
    setSnap({
      docs: [makeDocSnap("invite-1", inviteData)],
      empty: false,
    });

    const result = await getInviteByToken("test-token");

    expect(result).toMatchObject({
      id: "invite-1",
      projectId: "project-1",
      status: "pending",
    });
  });

  it("auto-expires old invites", async () => {
    const oldDate = new Date();
    oldDate.setDate(oldDate.getDate() - 15); // 15 days ago

    const inviteData = makePendingInvite({
      createdAt: { toDate: () => oldDate },
    });
    setSnap({
      docs: [makeDocSnap("invite-expired", inviteData)],
      empty: false,
    });
    setDocSnap({
      exists: true,
      id: "invite-expired",
      data: () => inviteData,
    });

    const result = await getInviteByToken("old-token");

    expect(result?.status).toBe("expired");
    expect(mockTransaction.update).toHaveBeenCalledWith(mockDocRef, {
      status: "expired",
    });
  });
});

// =====================================================================
// getInviteById
// =====================================================================
describe("getInviteById", () => {
  it("returns null when invite does not exist", async () => {
    setDocSnap({ exists: false });

    const result = await getInviteById("nonexistent-id");

    expect(result).toBeNull();
  });

  it("returns invite when found", async () => {
    const inviteData = makePendingInvite();
    setDocSnap({
      exists: true,
      id: "invite-123",
      data: () => inviteData,
    });

    const result = await getInviteById("invite-123");

    expect(result).toMatchObject({
      projectId: "project-1",
      status: "pending",
    });
  });
});

// =====================================================================
// acceptInvite
// =====================================================================
describe("acceptInvite", () => {
  it("fails when invite not found", async () => {
    setDocSnap({ exists: false });

    const result = await acceptInvite("nonexistent", "builder-1");

    expect(result).toEqual({ success: false, error: "Invite not found" });
  });

  it("fails when invite already accepted", async () => {
    const inviteData = makePendingInvite({ status: "accepted" });
    setDocSnap({
      exists: true,
      id: "invite-1",
      data: () => inviteData,
    });

    const result = await acceptInvite("invite-1", "builder-1");

    expect(result).toEqual({
      success: false,
      error: "Invite already accepted",
    });
  });

  it("fails when invite already declined", async () => {
    const inviteData = makePendingInvite({ status: "declined" });
    setDocSnap({
      exists: true,
      id: "invite-1",
      data: () => inviteData,
    });

    const result = await acceptInvite("invite-1", "builder-1");

    expect(result).toEqual({
      success: false,
      error: "Invite already declined",
    });
  });

  it("fails when invite is expired", async () => {
    const oldDate = new Date();
    oldDate.setDate(oldDate.getDate() - 15);

    const inviteData = makePendingInvite({
      createdAt: { toDate: () => oldDate },
    });
    setDocSnap({
      exists: true,
      id: "invite-1",
      data: () => inviteData,
    });

    const result = await acceptInvite("invite-1", "builder-1");

    expect(result).toEqual({ success: false, error: "Invite has expired" });
    expect(mockTransaction.update).toHaveBeenCalledWith(mockDocRef, {
      status: "expired",
    });
  });

  it("fails when builder tries to join their own project", async () => {
    const inviteData = makePendingInvite({ ownerId: "builder-1" });
    setDocSnap({
      exists: true,
      id: "invite-1",
      data: () => inviteData,
    });

    const result = await acceptInvite("invite-1", "builder-1");

    expect(result).toEqual({
      success: false,
      error: "Cannot join your own project",
    });
  });

  it("fails closed when an invite has no project owner", async () => {
    setDocSnap({
      exists: true,
      id: "invite-1",
      data: () => makePendingInvite({ ownerId: "" }),
    });

    await expect(acceptInvite("invite-1", "builder-1")).resolves.toEqual({
      success: false,
      error: "Project owner not found",
    });
  });

  it("does not accept an invite when its project was removed", async () => {
    mockDocRef.get = vi
      .fn()
      .mockResolvedValueOnce({
        exists: true,
        id: "invite-1",
        data: () => makePendingInvite({ ownerId: "owner-1" }),
      })
      .mockResolvedValueOnce({ exists: false });

    await expect(acceptInvite("invite-1", "builder-1")).resolves.toEqual({
      success: false,
      error: "Project not found",
    });
    expect(mockTransaction.update).not.toHaveBeenCalled();
  });

  it("allows only one accepter to consume the same invite", async () => {
    useSerializedInviteTransactions();

    const results = await Promise.all([
      acceptInvite("invite-1", "builder-1"),
      acceptInvite("invite-1", "builder-2"),
    ]);

    expect(results).toEqual([
      { success: true },
      { success: false, error: "Invite already accepted" },
    ]);
    expect(runTransactionSpy).toHaveBeenCalledTimes(2);
  });
});

// =====================================================================
// acceptInvite — co-ownership (kind: "co_owner")
// =====================================================================
describe("acceptInvite co-ownership", () => {
  it("adds the accepter to coOwnerIds (not collaborators) for a co_owner invite", async () => {
    // The mock reuses one doc snapshot for both the invite read and the
    // project read; an invite payload without coOwnerIds means an empty owner
    // set, so the accept proceeds.
    setDocSnap({
      exists: true,
      id: "invite-1",
      data: () => makePendingInvite({ kind: "co_owner", ownerId: "owner-1" }),
    });

    const result = await acceptInvite("invite-1", "builder-1");

    expect(result).toEqual({ success: true });
    expect(mockTransaction.update).toHaveBeenCalledWith(
      mockDocRef,
      expect.objectContaining({
        coOwnerIds: { _arrayUnion: ["builder-1"] },
        ownerPageVisible: { _arrayRemove: ["builder-1"] },
        ownerPageHidden: { _arrayUnion: ["builder-1"] },
      }),
    );
    expect(mockTransaction.update).toHaveBeenCalledWith(mockDocRef, {
      status: "accepted",
      respondedAt: "SERVER_TIMESTAMP",
      acceptedBy: "builder-1",
    });
    expect(mockBatch.commit).not.toHaveBeenCalled();
    // Must NOT write the collaborators array for a co-owner.
    const wroteCollaborators = mockTransaction.update.mock.calls.some(
      (call: any[]) =>
        call[1] &&
        Object.prototype.hasOwnProperty.call(call[1], "collaborators"),
    );
    expect(wroteCollaborators).toBe(false);
  });

  it("fails when already a co-owner", async () => {
    setDocSnap({
      exists: true,
      id: "invite-1",
      data: () =>
        makePendingInvite({
          kind: "co_owner",
          ownerId: "owner-1",
          coOwnerIds: ["builder-1"],
        }),
    });

    const result = await acceptInvite("invite-1", "builder-1");

    expect(result).toEqual({
      success: false,
      error: "Already a co-owner of this project",
    });
  });

  it("still adds a collaborator (with synced collaboratorIds) for a default invite", async () => {
    setDocSnap({
      exists: true,
      id: "invite-1",
      data: () => makePendingInvite({ ownerId: "owner-1" }), // no kind → collaborator
    });

    const result = await acceptInvite("invite-1", "builder-1");

    expect(result).toEqual({ success: true });
    expect(mockTransaction.update).toHaveBeenCalledWith(
      mockDocRef,
      expect.objectContaining({
        collaboratorIds: { _arrayUnion: ["builder-1"] },
      }),
    );
  });

  it("does not add a collaborator twice", async () => {
    setDocSnap({
      exists: true,
      id: "invite-1",
      data: () =>
        makePendingInvite({
          ownerId: "owner-1",
          collaborators: [{ builderId: "builder-1", role: "developer" }],
        }),
    });

    await expect(acceptInvite("invite-1", "builder-1")).resolves.toEqual({
      success: false,
      error: "Already a collaborator on this project",
    });
    expect(mockTransaction.update).not.toHaveBeenCalled();
  });
});

// =====================================================================
// removeCoOwner
// =====================================================================
describe("removeCoOwner", () => {
  it("removes the uid from coOwnerIds and clears their contribution + presence", async () => {
    await removeCoOwner("owner-1", "project-1", "co-1");

    expect(mockDocRef.update).toHaveBeenCalledWith({
      coOwnerIds: { _arrayRemove: ["co-1"] },
      ownerPageVisible: { _arrayRemove: ["co-1"] },
      ownerPageHidden: { _arrayRemove: ["co-1"] },
      "ownerContributions.co-1": { _delete: true },
    });
  });
});

// =====================================================================
// declineInvite
// =====================================================================
describe("declineInvite", () => {
  it("fails when invite not found", async () => {
    setDocSnap({ exists: false });

    const result = await declineInvite("nonexistent");

    expect(result).toEqual({ success: false, error: "Invite not found" });
  });

  it("fails when invite already processed", async () => {
    const inviteData = makePendingInvite({ status: "accepted" });
    setDocSnap({
      exists: true,
      id: "invite-1",
      data: () => inviteData,
    });

    const result = await declineInvite("invite-1");

    expect(result).toEqual({
      success: false,
      error: "Invite already accepted",
    });
  });

  it("successfully declines pending invite", async () => {
    const inviteData = makePendingInvite();
    setDocSnap({
      exists: true,
      id: "invite-1",
      data: () => inviteData,
    });

    const result = await declineInvite("invite-1");

    expect(result).toEqual({ success: true });
    expect(mockTransaction.update).toHaveBeenCalledWith(mockDocRef, {
      status: "declined",
      respondedAt: "SERVER_TIMESTAMP",
    });
  });

  it("allows only one concurrent decline to consume an invite", async () => {
    useSerializedInviteTransactions();

    const results = await Promise.all([
      declineInvite("invite-1"),
      declineInvite("invite-1"),
    ]);

    expect(results).toEqual([
      { success: true },
      { success: false, error: "Invite already declined" },
    ]);
  });

  it("cannot overwrite an acceptance with a stale decline", async () => {
    useSerializedInviteTransactions();

    const results = await Promise.all([
      acceptInvite("invite-1", "builder-1"),
      declineInvite("invite-1"),
    ]);

    expect(results).toEqual([
      { success: true },
      { success: false, error: "Invite already accepted" },
    ]);
  });
});

// =====================================================================
// listProjectInvites
// =====================================================================
describe("listProjectInvites", () => {
  it("returns empty array when no invites", async () => {
    setSnap({ docs: [], empty: true });

    const result = await listProjectInvites("project-1");

    expect(result).toEqual([]);
    expect(whereSpy).toHaveBeenCalledWith("projectId", "==", "project-1");
    expect(orderBySpy).toHaveBeenCalledWith("createdAt", "desc");
  });

  it("returns all invites for project", async () => {
    setSnap({
      docs: [
        makeDocSnap("inv-1", makePendingInvite({ inviteeEmail: "a@test.com" })),
        makeDocSnap(
          "inv-2",
          makePendingInvite({ inviteeEmail: "b@test.com", status: "accepted" }),
        ),
      ],
      empty: false,
    });
    const result = await listProjectInvites("project-1");

    expect(result).toHaveLength(2);
    expect(result[0].id).toBe("inv-1");
    expect(result[1].id).toBe("inv-2");
  });

  it("does not return owner or token storage fields in invite summaries", async () => {
    setSnap({
      docs: [
        makeDocSnap(
          "inv-private",
          makePendingInvite({
            ownerId: "owner-secret",
            inviteToken: "token-secret",
          }),
        ),
      ],
      empty: false,
    });

    const result = await listProjectInvites("project-1");

    expect(result[0]).not.toHaveProperty("ownerId");
    expect(result[0]).toHaveProperty("inviteToken", "token-secret");
  });

  it("uses safe defaults when a stored invite is malformed", async () => {
    setSnap({
      docs: [
        makeDocSnap("inv-malformed", { inviteeEmail: "person@example.com" }),
      ],
      empty: false,
    });

    const result = await listProjectInvites("project-1");

    expect(result[0]).toMatchObject({
      id: "inv-malformed",
      projectId: "",
      inviterId: "",
      role: "other",
      kind: "collaborator",
      status: "pending",
    });
    expect(result[0]?.createdAt).toBeInstanceOf(Date);
    expect(result[0]?.respondedAt).toBeUndefined();
  });
});

// =====================================================================
// listPendingInvitesForUser
// =====================================================================
describe("listPendingInvitesForUser", () => {
  it("returns empty array when no pending invites", async () => {
    setSnap({ docs: [], empty: true });

    const result = await listPendingInvitesForUser("test@example.com");

    expect(result).toEqual([]);
    expect(whereSpy).toHaveBeenCalledWith(
      "inviteeEmail",
      "==",
      "test@example.com",
    );
    expect(whereSpy).toHaveBeenCalledWith("status", "==", "pending");
  });

  it("normalizes email to lowercase", async () => {
    setSnap({ docs: [], empty: true });

    await listPendingInvitesForUser("  TEST@EXAMPLE.COM  ");

    expect(whereSpy).toHaveBeenCalledWith(
      "inviteeEmail",
      "==",
      "test@example.com",
    );
  });

  it("filters out expired invites", async () => {
    const oldDate = new Date();
    oldDate.setDate(oldDate.getDate() - 15);

    setSnap({
      docs: [
        makeDocSnap(
          "inv-expired",
          makePendingInvite({ createdAt: { toDate: () => oldDate } }),
        ),
        makeDocSnap("inv-valid", makePendingInvite()),
      ],
      empty: false,
    });
    setDocSnap({
      exists: true,
      id: "inv-expired",
      data: () => makePendingInvite({ createdAt: { toDate: () => oldDate } }),
    });

    const result = await listPendingInvitesForUser("test@example.com");

    expect(result).toHaveLength(1);
    expect(result[0].id).toBe("inv-valid");
    expect(mockTransaction.update).toHaveBeenCalledWith(mockDocRef, {
      status: "expired",
    });
  });
});

// =====================================================================
// revokeInvite
// =====================================================================
describe("revokeInvite", () => {
  it("fails when invite not found", async () => {
    setDocSnap({ exists: false });

    const result = await revokeInvite("nonexistent", "requester-1");

    expect(result).toEqual({ success: false, error: "Invite not found" });
  });

  it("fails when requester is not owner or inviter", async () => {
    setDocSnap({
      exists: true,
      data: () => ({
        ownerId: "owner-1",
        inviterId: "inviter-1",
        status: "pending",
      }),
    });

    const result = await revokeInvite("invite-1", "unauthorized-user");

    expect(result).toEqual({
      success: false,
      error: "Not authorized to revoke this invite",
    });
  });

  it("fails when invite is not pending", async () => {
    setDocSnap({
      exists: true,
      data: () => ({
        ownerId: "owner-1",
        inviterId: "inviter-1",
        status: "accepted",
      }),
    });

    const result = await revokeInvite("invite-1", "owner-1");

    expect(result).toEqual({
      success: false,
      error: "Cannot revoke accepted invite",
    });
  });

  it("successfully revokes when requester is owner", async () => {
    setDocSnap({
      exists: true,
      data: () => ({
        ownerId: "owner-1",
        inviterId: "inviter-1",
        status: "pending",
        projectId: "project-1",
        role: "developer",
      }),
    });

    const result = await revokeInvite("invite-1", "owner-1");

    expect(result).toEqual({ success: true });
    expect(mockTransaction.delete).toHaveBeenCalledWith(mockDocRef);
  });

  it("successfully revokes when requester is inviter", async () => {
    setDocSnap({
      exists: true,
      data: () => ({
        ownerId: "owner-1",
        inviterId: "inviter-1",
        status: "pending",
        projectId: "project-1",
        role: "developer",
      }),
    });

    const result = await revokeInvite("invite-1", "inviter-1");

    expect(result).toEqual({ success: true });
    expect(mockTransaction.delete).toHaveBeenCalledWith(mockDocRef);
  });

  it("allows only one concurrent revoke to consume an invite", async () => {
    useSerializedInviteTransactions();

    const results = await Promise.all([
      revokeInvite("invite-1", "owner-1"),
      revokeInvite("invite-1", "owner-1"),
    ]);

    expect(results).toEqual([
      { success: true },
      { success: false, error: "Invite not found" },
    ]);
  });

  it("cannot erase the receipt for an accepted invite", async () => {
    useSerializedInviteTransactions();

    const results = await Promise.all([
      acceptInvite("invite-1", "builder-1"),
      revokeInvite("invite-1", "owner-1"),
    ]);

    expect(results).toEqual([
      { success: true },
      { success: false, error: "Cannot revoke accepted invite" },
    ]);
  });
});
