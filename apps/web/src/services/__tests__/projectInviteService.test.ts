import { describe, it, expect, vi, beforeEach } from "vitest";

// ── Hoisted mocks ────────────────────────────────────────────────────
const {
  mockFieldValue,
  mockDocRef,
  mockTransaction,
  runTransactionSpy,
  collectionSpy,
  whereSpy,
  setSnap,
  setDocSnap,
  setBuilderDocSnap,
  setBuilderDocSnapFor,
  resetDocGet,
} = vi.hoisted(() => {
  const _mockFieldValue = {
    serverTimestamp: () => "SERVER_TIMESTAMP",
    arrayUnion: (...args: unknown[]) => ({ _arrayUnion: args }),
    arrayRemove: (...args: unknown[]) => ({ _arrayRemove: args }),
    delete: () => ({ _delete: true }),
  };

  let _docSnap: any = { exists: false, data: () => ({}) };
  let _builderDocSnap: any = {
    exists: true,
    data: () => ({ displayName: "Test User" }),
  };
  let _builderDocSnaps = new Map<string, any>();
  const _defaultDocGet = async () => _docSnap;

  const _mockDocRef: Record<string, any> = {
    id: "mock-doc-id",
    get: _defaultDocGet,
    set: vi.fn(async () => {}),
    update: vi.fn(async () => {}),
    delete: vi.fn(async () => {}),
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
  const _mockBuilderDocRef = (id: string): Record<string, any> => ({
    id,
    get: async () => _builderDocSnaps.get(id) ?? _builderDocSnap,
    collection: (..._args: any[]) => _subQ,
  });

  // Top-level query for invites/builders collection
  const _topQ: Record<string, any> = {
    where: _whereSpy,
    orderBy: _orderBySpy,
    limit: _limitSpy,
    get: async () => _snap,
    doc: (id: string) => _mockBuilderDocRef(id),
  };

  // Direct doc access also uses _mockDocRef
  _topQ.doc = (..._args: any[]) => _mockDocRef;

  const _collectionSpy = vi.fn((name: string) => {
    // For "builders" collection, return the builder-aware query
    if (name === "builders") {
      return {
        doc: (id: string) => _mockBuilderDocRef(id),
      };
    }
    // For "project_invites" collection, return the invite query
    return _topQ;
  });
  return {
    mockFieldValue: _mockFieldValue,
    mockDocRef: _mockDocRef,
    mockTransaction: _mockTransaction,
    runTransactionSpy: _runTransactionSpy,
    collectionSpy: _collectionSpy,
    whereSpy: _whereSpy,
    limitSpy: _limitSpy,
    setSnap: (s: any) => {
      _snap = s;
    },
    setDocSnap: (s: any) => {
      _docSnap = s;
    },
    setBuilderDocSnap: (s: any) => {
      _builderDocSnap = s;
      _builderDocSnaps = new Map();
    },
    setBuilderDocSnapFor: (id: string, s: any) => {
      _builderDocSnaps.set(id, s);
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
    runTransaction: runTransactionSpy,
  },
}));

vi.mock("@/lib/tokenEncryption", () => ({
  decryptField: (value: string) => value.replace(/^encrypted:/, ""),
}));

// ── Import under test ────────────────────────────────────────────────
import {
  getInviteByToken,
  acceptInvite as acceptPersistedInvite,
  declineInvite as declinePersistedInvite,
  listPendingInvitesForUser,
  removeCoOwner,
  resolvePendingInviteView,
} from "../projectInviteService";

function acceptInvite(
  inviteId: string,
  builderId: string,
  expectedOwnerId = "owner-1",
) {
  return acceptPersistedInvite(inviteId, builderId, expectedOwnerId);
}

function declineInvite(inviteId: string, expectedOwnerId = "owner-1") {
  return declinePersistedInvite(inviteId, expectedOwnerId);
}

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
    inviterId: "owner-1",
    title: "Shared Project",
    description: "A private invitation.",
    privacy: "private",
    inviteeEmail: "test@example.com",
    inviteToken: "test-token",
    role: "developer",
    status: "pending",
    createdAt: { toDate: () => new Date() },
    lastActiveAt: { toDate: () => new Date() },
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
            data: () => makePendingInvite({ collaborators: [] }),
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
  setBuilderDocSnap({
    exists: true,
    data: () => ({ displayName: "Test User" }),
  });
  resetDocGet();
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
      ownerId: "owner-1",
      status: "pending",
    });
  });

  it("keeps legacy missing kind as collaborator authority", async () => {
    setSnap({
      docs: [makeDocSnap("invite-1", makePendingInvite({ kind: undefined }))],
      empty: false,
    });

    await expect(getInviteByToken("test-token")).resolves.toMatchObject({
      kind: "collaborator",
    });
  });

  it.each([
    ["projectId", ""],
    ["ownerId", ""],
    ["ownerId", 42],
    ["ownerId", undefined],
    ["inviterId", ""],
    ["role", "administrator"],
    ["status", "fresh"],
    ["createdAt", undefined],
  ])("rejects a bearer invite with malformed %s", async (field, value) => {
    setSnap({
      docs: [
        makeDocSnap("invite-corrupt", makePendingInvite({ [field]: value })),
      ],
      empty: false,
    });

    await expect(getInviteByToken("test-token")).resolves.toBeNull();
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

describe("resolvePendingInviteView", () => {
  it("returns only safe presentation fields for an active owner invite", async () => {
    const inviteData = makePendingInvite({
      title: "Shared Project",
      description: "A private invitation.",
    });
    setSnap({
      docs: [makeDocSnap("invite-1", inviteData)],
      empty: false,
    });
    setDocSnap({ exists: true, id: "invite-1", data: () => inviteData });
    const invite = await getInviteByToken("test-token");

    expect(invite).not.toBeNull();
    await expect(resolvePendingInviteView(invite!)).resolves.toEqual({
      project: {
        id: "project-1",
        title: "Shared Project",
        description: "A private invitation.",
      },
      inviter: { name: "Test User" },
    });
  });

  it("omits an unsafe legacy inviter avatar from the public preview", async () => {
    const inviteData = makePendingInvite({ title: "Shared Project" });
    setSnap({
      docs: [makeDocSnap("invite-1", inviteData)],
      empty: false,
    });
    setDocSnap({ exists: true, id: "invite-1", data: () => inviteData });
    setBuilderDocSnap({
      exists: true,
      data: () => ({
        displayName: "Test User",
        avatarUrl: "javascript:alert(1)",
      }),
    });
    const invite = await getInviteByToken("test-token");
    const view = await resolvePendingInviteView(invite!);

    expect(view).toMatchObject({
      inviter: { name: "Test User" },
    });
    expect(view?.inviter).not.toHaveProperty("avatarUrl");
  });

  it("suppresses a removed co-owner's delegated invite", async () => {
    const inviteData = makePendingInvite({
      inviterId: "former-co-owner",
      coOwnerIds: [],
    });
    setDocSnap({ exists: true, id: "invite-1", data: () => inviteData });
    const invite = {
      id: "invite-1",
      projectId: "project-1",
      ownerId: "owner-1",
      inviterId: "former-co-owner",
      role: "developer" as const,
      kind: "collaborator" as const,
      status: "pending" as const,
      createdAt: new Date(),
    };

    await expect(resolvePendingInviteView(invite)).resolves.toBeNull();
  });

  it("suppresses a preview if the persisted storage owner changed", async () => {
    setDocSnap({
      exists: true,
      id: "invite-1",
      data: () => makePendingInvite({ ownerId: "different-owner" }),
    });
    const invite = {
      id: "invite-1",
      projectId: "project-1",
      ownerId: "owner-1",
      inviterId: "owner-1",
      role: "developer" as const,
      kind: "collaborator" as const,
      status: "pending" as const,
      createdAt: new Date(),
    };

    await expect(resolvePendingInviteView(invite)).resolves.toBeNull();
  });

  it("decrypts an encrypted Project description through canonical hydration", async () => {
    const inviteData = makePendingInvite({
      privacy: "encrypted",
      description: "encrypted:owner-only context",
    });
    setDocSnap({ exists: true, id: "invite-1", data: () => inviteData });
    const invite = {
      id: "invite-1",
      projectId: "project-1",
      ownerId: "owner-1",
      inviterId: "owner-1",
      role: "developer" as const,
      kind: "collaborator" as const,
      status: "pending" as const,
      createdAt: new Date(),
    };

    await expect(resolvePendingInviteView(invite)).resolves.toMatchObject({
      project: { description: "owner-only context" },
    });
  });

  it("suppresses malformed Projects instead of previewing raw fields", async () => {
    const quarantine = vi.spyOn(console, "error").mockImplementation(() => {});
    const inviteData = makePendingInvite({ title: "" });
    setDocSnap({ exists: true, id: "invite-1", data: () => inviteData });
    const invite = {
      id: "invite-1",
      projectId: "project-1",
      ownerId: "owner-1",
      inviterId: "owner-1",
      role: "developer" as const,
      kind: "collaborator" as const,
      status: "pending" as const,
      createdAt: new Date(),
    };

    await expect(resolvePendingInviteView(invite)).resolves.toBeNull();
    expect(quarantine).toHaveBeenCalled();
    quarantine.mockRestore();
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

    const result = await acceptInvite("invite-1", "builder-1", "builder-1");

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
      error: "Project unavailable",
    });
  });

  it("fails closed if the persisted storage owner changed after token lookup", async () => {
    setDocSnap({
      exists: true,
      id: "invite-1",
      data: () => makePendingInvite({ ownerId: "different-owner" }),
    });

    await expect(
      acceptInvite("invite-1", "builder-1", "owner-1"),
    ).resolves.toEqual({
      success: false,
      error: "Project unavailable",
    });
    expect(mockTransaction.update).not.toHaveBeenCalled();
  });

  it.each([
    ["coOwnerIds", ["co-owner", 42]],
    ["collaborators", [{ builderId: "collaborator-without-authority" }]],
  ])(
    "does not mutate a Project with malformed %s membership",
    async (field, value) => {
      setDocSnap({
        exists: true,
        id: "invite-1",
        data: () => makePendingInvite({ [field]: value }),
      });

      await expect(acceptInvite("invite-1", "builder-1")).resolves.toEqual({
        success: false,
        error: "Project unavailable",
      });
      expect(mockTransaction.update).not.toHaveBeenCalled();
    },
  );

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

  it.each([
    ["collaborator", "suspended"],
    ["co_owner", "deleted"],
    ["collaborator", "disabled"],
    ["co_owner", "deleting"],
  ] as const)(
    "does not grant %s authority after the owner is %s",
    async (kind, status) => {
      setDocSnap({
        exists: true,
        id: "invite-1",
        data: () => makePendingInvite({ ownerId: "owner-1", kind }),
      });
      setBuilderDocSnap({
        exists: true,
        data: () => ({ status }),
      });

      await expect(acceptInvite("invite-1", "builder-1")).resolves.toEqual({
        success: false,
        error: "Project unavailable",
      });
      expect(mockTransaction.update).not.toHaveBeenCalled();
    },
  );

  it("fails closed when the storage owner's Builder record is missing", async () => {
    setDocSnap({
      exists: true,
      id: "invite-1",
      data: () => makePendingInvite({ ownerId: "owner-1" }),
    });
    setBuilderDocSnap({ exists: false, data: () => ({}) });

    await expect(acceptInvite("invite-1", "builder-1")).resolves.toEqual({
      success: false,
      error: "Project unavailable",
    });
    expect(mockTransaction.update).not.toHaveBeenCalled();
  });

  it.each(["collaborator", "co_owner"] as const)(
    "does not grant %s authority while the recipient is deleting their account",
    async (kind) => {
      setDocSnap({
        exists: true,
        id: "invite-1",
        data: () => makePendingInvite({ ownerId: "owner-1", kind }),
      });
      setBuilderDocSnapFor("builder-1", {
        exists: true,
        data: () => ({ status: "deleting" }),
      });

      await expect(acceptInvite("invite-1", "builder-1")).resolves.toEqual({
        success: false,
        error: "Project unavailable",
      });
      expect(mockTransaction.update).not.toHaveBeenCalled();
    },
  );

  it("fails closed when the recipient Builder record is missing", async () => {
    setDocSnap({
      exists: true,
      id: "invite-1",
      data: () => makePendingInvite({ ownerId: "owner-1" }),
    });
    setBuilderDocSnapFor("builder-1", {
      exists: false,
      data: () => ({}),
    });

    await expect(acceptInvite("invite-1", "builder-1")).resolves.toEqual({
      success: false,
      error: "Project unavailable",
    });
    expect(mockTransaction.update).not.toHaveBeenCalled();
  });

  it.each(["collaborator", "co_owner"] as const)(
    "rejects a removed co-owner's pending %s invite",
    async (kind) => {
      setDocSnap({
        exists: true,
        id: "invite-1",
        data: () =>
          makePendingInvite({
            ownerId: "owner-1",
            inviterId: "former-co-owner",
            kind,
            coOwnerIds: [],
          }),
      });
      setBuilderDocSnapFor("former-co-owner", {
        exists: true,
        data: () => ({ status: "active" }),
      });

      await expect(acceptInvite("invite-1", "builder-1")).resolves.toEqual({
        success: false,
        error: "Project unavailable",
      });
      expect(mockTransaction.update).not.toHaveBeenCalled();
    },
  );

  it("rejects a suspended co-owner's still-pending delegated invite", async () => {
    setDocSnap({
      exists: true,
      id: "invite-1",
      data: () =>
        makePendingInvite({
          ownerId: "owner-1",
          inviterId: "suspended-co-owner",
          coOwnerIds: ["suspended-co-owner"],
        }),
    });
    setBuilderDocSnapFor("suspended-co-owner", {
      exists: true,
      data: () => ({ status: "suspended" }),
    });

    await expect(acceptInvite("invite-1", "builder-1")).resolves.toEqual({
      success: false,
      error: "Project unavailable",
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
          collaborators: [
            {
              builderId: "builder-1",
              role: "developer",
              joinedAt: { toDate: () => new Date() },
              invitedBy: "owner-1",
            },
          ],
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
    setDocSnap({
      exists: true,
      id: "project-1",
      data: () => makePendingInvite({ coOwnerIds: ["co-1"] }),
    });

    await removeCoOwner("owner-1", "project-1", "owner-1", "co-1");

    expect(mockTransaction.update).toHaveBeenCalledWith(mockDocRef, {
      coOwnerIds: { _arrayRemove: ["co-1"] },
      ownerPageVisible: { _arrayRemove: ["co-1"] },
      ownerPageHidden: { _arrayRemove: ["co-1"] },
      "ownerContributions.co-1": { _delete: true },
    });
  });

  it("does not remove membership after a co-owner loses authority", async () => {
    setDocSnap({
      exists: true,
      id: "project-1",
      data: () => makePendingInvite({ coOwnerIds: [] }),
    });

    await expect(
      removeCoOwner("owner-1", "project-1", "co-1", "co-1"),
    ).rejects.toThrow("caller lacks edit authority");
    expect(mockTransaction.update).not.toHaveBeenCalled();
  });

  it("does not mutate membership while the actor is deleting", async () => {
    setDocSnap({
      exists: true,
      id: "project-1",
      data: () => makePendingInvite({ coOwnerIds: ["co-1"] }),
    });
    setBuilderDocSnapFor("co-1", {
      exists: true,
      data: () => ({ status: "deleting" }),
    });

    await expect(
      removeCoOwner("owner-1", "project-1", "co-1", "co-1"),
    ).rejects.toThrow("caller lacks edit authority");
    expect(mockTransaction.update).not.toHaveBeenCalled();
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

  it("does not decline a record whose storage owner changed after lookup", async () => {
    setDocSnap({
      exists: true,
      id: "invite-1",
      data: () => makePendingInvite({ ownerId: "different-owner" }),
    });

    await expect(declineInvite("invite-1", "owner-1")).resolves.toEqual({
      success: false,
      error: "Project unavailable",
    });
    expect(mockTransaction.update).not.toHaveBeenCalled();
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
