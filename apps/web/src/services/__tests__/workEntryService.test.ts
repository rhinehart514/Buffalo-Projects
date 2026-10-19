import { describe, it, expect, vi, beforeEach } from "vitest";

// ── Hoisted mocks ────────────────────────────────────────────────────
const {
  mockAdminDb,
  mockFieldValue,
  mockWorkEntriesQuery,
  mockCollectionRef,
  mockDocRef,
  mockTransaction,
  runTransactionSpy,
  resolveEditableProject,
  resolveReadableProject,
  setDocSnap,
} = vi.hoisted(() => {
  const _mockFieldValue = {
    serverTimestamp: () => "SERVER_TIMESTAMP",
    delete: () => ({ _delete: true }),
  };

  let _snap: any = { docs: [], empty: true };
  let _docSnap: any = { exists: false };

  const _mockQuery: Record<string, any> = {};
  _mockQuery.where = vi.fn(() => _mockQuery);
  _mockQuery.orderBy = vi.fn(() => _mockQuery);
  _mockQuery.limit = vi.fn(() => _mockQuery);
  _mockQuery.get = async () => _snap;

  const _mockDocRef: Record<string, any> = {
    id: "mock-entry-id",
    get: async () => _docSnap,
    create: vi.fn(async () => {}),
    set: vi.fn(async () => {}),
    update: vi.fn(async () => {}),
    delete: vi.fn(async () => {}),
  };

  const _mockCollectionRef: Record<string, any> = {
    doc: vi.fn(() => _mockDocRef),
    add: vi.fn(async () => ({ id: "new-entry-id" })),
    where: vi.fn(() => _mockQuery),
    orderBy: vi.fn(() => _mockQuery),
  };

  const _mockBuilderDocRef = {
    collection: vi.fn(() => _mockCollectionRef),
  };

  const _mockBuildersCollection = {
    doc: vi.fn(() => _mockBuilderDocRef),
  };

  const _mockTransaction = {
    get: vi.fn(
      async <T>(ref: { get?: () => Promise<T> }): Promise<T> =>
        ref.get ? ref.get() : (_docSnap as T),
    ),
    create: vi.fn(),
    set: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  };
  const _runTransactionSpy = vi.fn(
    async <T>(
      callback: (transaction: typeof _mockTransaction) => T | Promise<T>,
    ): Promise<T> => callback(_mockTransaction),
  );

  const _mockAdminDb = {
    collection: vi.fn((name: string) => {
      if (name === "builders") {
        return _mockBuildersCollection;
      }
      return {};
    }),
    runTransaction: _runTransactionSpy,
  };

  const _resolveEditableProject = vi.fn();
  const _resolveReadableProject = vi.fn();

  return {
    mockAdminDb: _mockAdminDb,
    mockFieldValue: _mockFieldValue,
    mockWorkEntriesQuery: _mockQuery,
    mockCollectionRef: _mockCollectionRef,
    mockDocRef: _mockDocRef,
    mockTransaction: _mockTransaction,
    runTransactionSpy: _runTransactionSpy,
    resolveEditableProject: _resolveEditableProject,
    resolveReadableProject: _resolveReadableProject,
    setSnap: (s: any) => {
      _snap = s;
    },
    setDocSnap: (s: any) => {
      _docSnap = s;
    },
  };
});

vi.mock("firebase-admin/firestore", () => ({
  FieldValue: mockFieldValue,
}));

vi.mock("@/services/firebaseAdmin", () => ({
  adminDb: mockAdminDb,
}));

vi.mock("@/services/normalizers/ids", () => ({
  workEntryId: (builderId: string, source: string, ref: string) =>
    `${builderId}-${source}-${ref}`,
}));

// Import after the Firestore and Project-boundary mocks are installed.
// ── Import under test ────────────────────────────────────────────────
import * as projectService from "@/services/projectService";

vi.spyOn(projectService, "resolveEditableProject").mockImplementation(
  resolveEditableProject,
);
vi.spyOn(projectService, "resolveReadableProject").mockImplementation(
  resolveReadableProject,
);
const {
  createWorkEntryIdempotent,
  createManualWorkEntry,
  resolveVisibleProjectIds,
  getPublicWorkLog,
  getWorkEntries,
  getOwnWorkEntriesPage,
  getAuthorizedProjectWorkEntries,
  updateWorkEntry,
  deleteWorkEntry,
} = await import("../workEntryService");
import type { Project } from "@/types/domain";

// Wire the standard workEntries/projects collection mock for createManualWorkEntry.
function mockManualCollections(opts?: { entryId?: string; held?: number }) {
  mockDocRef.id = opts?.entryId ?? "entry-id";
  const held = opts?.held ?? 0;
  mockAdminDb.collection = vi.fn((name: string) => {
    if (name === "builders") {
      return {
        doc: vi.fn(() => ({
          collection: vi.fn((subName: string) => {
            if (subName === "workEntries") {
              return {
                doc: mockCollectionRef.doc,
                count: () => ({
                  get: async () => ({ data: () => ({ count: held }) }),
                }),
              };
            }
            if (subName === "projects") {
              return { doc: vi.fn(() => mockDocRef) };
            }
            return {};
          }),
        })),
      };
    }
    return {};
  }) as any;
  return {
    add: mockTransaction.set,
    projectUpdate: mockTransaction.update,
  };
}

function failNextTransaction(error: Error & { code?: number | string }) {
  runTransactionSpy.mockImplementationOnce(async (callback) => {
    await callback(mockTransaction);
    throw error;
  });
}

// ── Helpers ──────────────────────────────────────────────────────────
function makeWorkEntryDoc(id: string, data: Record<string, any>) {
  return {
    id,
    data: () => ({
      builderId: "stored-builder",
      source: "manual",
      title: "Work entry",
      visibility: "private",
      dateKey: "2024-01-01",
      occurredAt: { toDate: () => new Date("2024-01-01") },
      createdAt: { toDate: () => new Date("2024-01-01") },
      ...data,
    }),
  };
}

function makeVisibilityProject(
  id: string,
  privacy: Project["privacy"],
  overrides: Partial<Project> = {},
): Project {
  return {
    id,
    builderId: "builder-1",
    title: id,
    description: "Project description",
    privacy,
    order: 0,
    createdAt: new Date("2024-01-01"),
    lastActiveAt: new Date("2024-01-01"),
    ...overrides,
  };
}

// ── Tests ────────────────────────────────────────────────────────────
describe("workEntryService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resolveEditableProject.mockResolvedValue({ storageOwnerId: "builder-1" });
    resolveReadableProject.mockResolvedValue({ storageOwnerId: "builder-1" });
    mockWorkEntriesQuery.get = async () => ({ docs: [], empty: true });
    setDocSnap({
      id: "project-1",
      exists: true,
      data: () => ({
        title: "Project",
        description: "Project description",
        privacy: "private",
        coOwnerIds: [],
        createdAt: { toDate: () => new Date("2026-08-01") },
        lastActiveAt: { toDate: () => new Date("2026-08-02") },
      }),
    });
    mockDocRef.create.mockResolvedValue(undefined);
    mockDocRef.id = "mock-entry-id";
    runTransactionSpy.mockImplementation(async (callback) =>
      callback(mockTransaction),
    );
    mockCollectionRef.doc.mockImplementation(() => mockDocRef);
  });

  describe("createWorkEntryIdempotent", () => {
    it.each([
      [
        "empty title",
        { source: "manual", title: "   ", visibility: "private" },
      ],
      [
        "non-http evidence URL",
        {
          source: "manual",
          title: "Unsafe evidence",
          visibility: "private",
          evidenceLinks: ["javascript:alert(1)"],
        },
      ],
      [
        "non-finite metric",
        {
          source: "manual",
          title: "Bad metric",
          visibility: "private",
          metric: {
            label: "Revenue",
            value: Number.POSITIVE_INFINITY,
            unit: "usd",
          },
        },
      ],
      [
        "invalid occurrence date",
        {
          source: "manual",
          title: "Bad date",
          visibility: "private",
          occurredAt: new Date("not-a-date"),
        },
      ],
    ])(
      "rejects %s before resolving authority or writing",
      async (_case, data) => {
        await expect(
          createWorkEntryIdempotent("builder-1", "stable-ref", data as never),
        ).rejects.toThrow();

        expect(resolveEditableProject).not.toHaveBeenCalled();
        expect(runTransactionSpy).not.toHaveBeenCalled();
        expect(mockTransaction.create).not.toHaveBeenCalled();
      },
    );

    it("creates a new work entry with deterministic id", async () => {
      const result = await createWorkEntryIdempotent(
        "builder-1",
        "commit-abc",
        {
          source: "github_commit",
          title: "Fix bug",
          visibility: "public",
        },
      );

      expect(result.id).toBe("builder-1-github_commit-commit-abc");
      expect(result.created).toBe(true);
      expect(mockTransaction.create).toHaveBeenCalledWith(
        mockDocRef,
        expect.objectContaining({ title: "Fix bug" }),
      );
      expect(runTransactionSpy).toHaveBeenCalledTimes(1);
    });

    it("creates a linked idempotent entry and Project recency in one transaction", async () => {
      resolveEditableProject.mockResolvedValueOnce({
        storageOwnerId: "storage-owner",
      });
      setDocSnap({
        id: "project-1",
        exists: true,
        data: () => ({
          title: "Shared Project",
          description: "Shared",
          privacy: "private",
          coOwnerIds: ["builder-1"],
          createdAt: { toDate: () => new Date("2026-08-01") },
          lastActiveAt: { toDate: () => new Date("2026-08-02") },
        }),
      });

      await expect(
        createWorkEntryIdempotent("builder-1", "commit-linked", {
          source: "github_commit",
          title: "Linked fix",
          visibility: "public",
          projectId: "project-1",
        }),
      ).resolves.toEqual({
        id: "builder-1-github_commit-commit-linked",
        created: true,
      });

      expect(mockTransaction.create).toHaveBeenCalledTimes(1);
      expect(mockTransaction.update).toHaveBeenCalledWith(mockDocRef, {
        lastActiveAt: "SERVER_TIMESTAMP",
      });
      expect(runTransactionSpy).toHaveBeenCalledTimes(1);
    });

    it("returns created: false when entry already exists", async () => {
      failNextTransaction(
        Object.assign(new Error("Already exists"), {
          code: "already-exists",
        }),
      );

      const result = await createWorkEntryIdempotent(
        "builder-1",
        "commit-abc",
        {
          source: "github_commit",
          title: "Fix bug",
          visibility: "public",
        },
      );

      expect(result.created).toBe(false);
      expect(runTransactionSpy).toHaveBeenCalledTimes(1);
    });

    it("handles numeric error code 6 (already-exists)", async () => {
      failNextTransaction(
        Object.assign(new Error("Document exists"), { code: 6 }),
      );

      const result = await createWorkEntryIdempotent("builder-1", "ref", {
        source: "manual",
        title: "Test",
        visibility: "public",
      });

      expect(result.created).toBe(false);
    });

    it("throws on unexpected errors", async () => {
      failNextTransaction(new Error("Network error"));

      await expect(
        createWorkEntryIdempotent("builder-1", "ref", {
          source: "manual",
          title: "Test",
          visibility: "public",
        }),
      ).rejects.toThrow("Network error");
    });
  });

  describe("createManualWorkEntry", () => {
    it("rejects malformed photo URLs before any Project lookup or write", async () => {
      await expect(
        createManualWorkEntry("builder-1", {
          title: "Photo proof",
          photoUrls: ["data:image/png;base64,unsafe"],
        }),
      ).rejects.toThrow();

      expect(resolveEditableProject).not.toHaveBeenCalled();
      expect(runTransactionSpy).not.toHaveBeenCalled();
      expect(mockTransaction.set).not.toHaveBeenCalled();
    });

    it("refuses a new entry once the Builder holds 5,000", async () => {
      mockManualCollections({ held: 5_000 });

      await expect(
        createManualWorkEntry("builder-1", { title: "One more" }),
      ).rejects.toMatchObject({ name: "BuilderCapError", cap: 5_000 });
      expect(runTransactionSpy).not.toHaveBeenCalled();
      expect(mockTransaction.set).not.toHaveBeenCalled();
    });

    it("creates manual work entry with required fields", async () => {
      mockManualCollections({ entryId: "manual-entry-id" });

      const result = await createManualWorkEntry("builder-1", {
        title: "Wrote documentation",
      });

      expect(result.id).toBe("manual-entry-id");
      expect(result.source).toBe("manual");
      expect(result.title).toBe("Wrote documentation");
      expect(mockTransaction.set).toHaveBeenCalledWith(
        mockDocRef,
        expect.objectContaining({ title: "Wrote documentation" }),
      );
      expect(runTransactionSpy).toHaveBeenCalledTimes(1);
    });

    it("preserves an integration event time and defaults it private", async () => {
      const occurredAt = new Date("2026-06-14T15:00:00Z");
      const { add } = mockManualCollections();

      const result = await createManualWorkEntry("builder-1", {
        title: "Completed Linear issue",
        source: "linear",
        sourceRef: "linear:issue:123",
        occurredAt,
      });

      expect(result.occurredAt).toEqual(occurredAt);
      expect(result.visibility).toBe("private");
      expect(mockTransaction.create).toHaveBeenCalledWith(
        mockDocRef,
        expect.objectContaining({
          occurredAt,
          dateKey: "2026-06-14",
          visibility: "private",
          sourceRef: "linear:issue:123",
        }),
      );
      expect(add).not.toHaveBeenCalled();
    });

    it("stores provider provenance directly on the WorkEntry", async () => {
      const { add } = mockManualCollections();

      await createManualWorkEntry("builder-1", {
        title: "Release note",
        source: "github_release",
      });

      expect(add).toHaveBeenCalledWith(
        mockDocRef,
        expect.objectContaining({
          source: "github_release",
          title: "Release note",
        }),
      );
    });

    it("returns the existing WorkEntry when an integration retries a sourceRef", async () => {
      const existing = makeWorkEntryDoc("ignored-path-id", {
        source: "mcp",
        sourceRef: "mcp:stable-op",
        title: "Existing MCP work",
        visibility: "private",
      });
      failNextTransaction(
        Object.assign(new Error("exists"), { code: "already-exists" }),
      );
      setDocSnap({ exists: true, data: existing.data });
      const { add } = mockManualCollections();

      const result = await createManualWorkEntry("builder-1", {
        title: "Existing MCP work",
        source: "mcp",
        sourceRef: "mcp:stable-op",
      });

      expect(result.id).toBe("builder-1-mcp-mcp:stable-op");
      expect(result.title).toBe("Existing MCP work");
      expect(mockCollectionRef.doc).toHaveBeenCalledWith(
        "builder-1-mcp-mcp:stable-op",
      );
      expect(add).not.toHaveBeenCalled();
    });

    it("keeps hand-entered updates distinct when no sourceRef is supplied", async () => {
      const { add } = mockManualCollections();

      await createManualWorkEntry("builder-1", { title: "Same update" });
      await createManualWorkEntry("builder-1", { title: "Same update" });

      expect(add).toHaveBeenCalledTimes(2);
      expect(mockTransaction.create).not.toHaveBeenCalled();
    });

    it("updates project lastActiveAt when projectId is provided", async () => {
      mockManualCollections();

      await createManualWorkEntry("builder-1", {
        title: "Work on project",
        projectId: "proj-123",
      });

      expect(mockTransaction.update).toHaveBeenCalledWith(mockDocRef, {
        lastActiveAt: "SERVER_TIMESTAMP",
      });
      expect(runTransactionSpy).toHaveBeenCalledTimes(1);
    });

    it("rejects a Project link the caller cannot edit before writing", async () => {
      resolveEditableProject.mockResolvedValueOnce(null);

      await expect(
        createManualWorkEntry("builder-1", {
          title: "Unauthorized project work",
          projectId: "project-owned-by-someone-else",
        }),
      ).rejects.toThrow("Project not found or caller lacks edit authority");

      expect(mockTransaction.set).not.toHaveBeenCalled();
    });

    it("fails a linked manual entry and Project recency as one transaction", async () => {
      mockManualCollections({ entryId: "entry-before-project-failure" });
      failNextTransaction(new Error("Transaction write failed"));

      await expect(
        createManualWorkEntry("builder-1", {
          title: "Atomic write",
          projectId: "project-1",
        }),
      ).rejects.toThrow("Transaction write failed");
      expect(mockTransaction.set).toHaveBeenCalledTimes(1);
      expect(mockTransaction.update).toHaveBeenCalledTimes(1);
      expect(runTransactionSpy).toHaveBeenCalledTimes(1);
    });

    it("rechecks co-owner authority transactionally before linking work", async () => {
      resolveEditableProject.mockResolvedValueOnce({
        storageOwnerId: "storage-owner",
      });
      // The initial resolver saw co-ownership; the transactional read observes
      // that it was revoked before either aggregate is written.
      setDocSnap({
        id: "project-1",
        exists: true,
        data: () => ({
          title: "Shared Project",
          description: "Shared",
          privacy: "private",
          coOwnerIds: [],
          createdAt: { toDate: () => new Date("2026-08-01") },
          lastActiveAt: { toDate: () => new Date("2026-08-02") },
        }),
      });

      await expect(
        createManualWorkEntry("builder-1", {
          title: "Revoked co-owner work",
          projectId: "project-1",
        }),
      ).rejects.toThrow("Project not found or caller lacks edit authority");
      expect(mockTransaction.set).not.toHaveBeenCalled();
      expect(mockTransaction.update).not.toHaveBeenCalled();
    });

    it.each(["deleting", "suspended"])(
      "rejects a %s acting Builder inside the linked write transaction",
      async (status) => {
        mockManualCollections();
        resolveEditableProject.mockResolvedValueOnce({
          storageOwnerId: "storage-owner",
        });
        setDocSnap({
          id: "builder-1",
          exists: true,
          data: () => ({ status }),
        });

        await expect(
          createManualWorkEntry("builder-1", {
            title: "Late write",
            projectId: "project-1",
          }),
        ).rejects.toThrow("Builder not found or account is disabled");

        expect(mockTransaction.set).not.toHaveBeenCalled();
        expect(mockTransaction.update).not.toHaveBeenCalled();
      },
    );

    it("rejects a missing acting Builder inside the linked write transaction", async () => {
      mockManualCollections();
      resolveEditableProject.mockResolvedValueOnce({
        storageOwnerId: "storage-owner",
      });
      setDocSnap({ exists: false, data: () => undefined });

      await expect(
        createManualWorkEntry("builder-1", {
          title: "Orphaned write",
          projectId: "project-1",
        }),
      ).rejects.toThrow("Builder not found or account is disabled");

      expect(mockTransaction.set).not.toHaveBeenCalled();
      expect(mockTransaction.update).not.toHaveBeenCalled();
    });
  });

  describe("members-only Project work", () => {
    function useEntryDocument() {
      // SAFETY: updateWorkEntry reads only builders/{id}/workEntries/{id} here.
      mockAdminDb.collection = vi.fn(() => ({
        doc: vi.fn(() => ({
          collection: vi.fn(() => ({ doc: vi.fn(() => mockDocRef) })),
        })),
      })) as any;
    }

    const sharedProject = (
      overrides: { readonly collaboratorIds?: readonly string[] } = {},
    ) => ({
      id: "project-1",
      exists: true,
      data: () => ({
        title: "Shared Project",
        description: "Shared",
        privacy: "private",
        coOwnerIds: [],
        collaboratorIds: ["builder-1"],
        createdAt: { toDate: () => new Date("2026-08-01") },
        lastActiveAt: { toDate: () => new Date("2026-08-02") },
        ...overrides,
      }),
    });

    it("lets a collaborator attach members-only work to a Project they belong to", async () => {
      const writes = mockManualCollections();
      resolveEditableProject.mockResolvedValueOnce(null);
      resolveReadableProject.mockResolvedValueOnce({
        storageOwnerId: "storage-owner",
        access: "collaborator",
      });
      setDocSnap(sharedProject());

      const entry = await createManualWorkEntry("builder-1", {
        title: "Wired the venue sign-up",
        projectId: "project-1",
        visibility: "project",
      });

      expect(entry.visibility).toBe("project");
      expect(writes.add).toHaveBeenCalledTimes(1);
      expect(writes.add.mock.calls[0]?.[1]).toMatchObject({
        visibility: "project",
        projectId: "project-1",
      });
    });

    it("refuses a collaborator's public work on a Project they cannot edit", async () => {
      mockManualCollections();
      resolveEditableProject.mockResolvedValueOnce(null);

      await expect(
        createManualWorkEntry("builder-1", {
          title: "Publishing someone else's Project",
          projectId: "project-1",
          visibility: "public",
        }),
      ).rejects.toThrow("Project not found or caller lacks edit authority");
      expect(resolveReadableProject).not.toHaveBeenCalled();
      expect(mockTransaction.set).not.toHaveBeenCalled();
    });

    it("refuses a collaborator removed before the linked write commits", async () => {
      mockManualCollections();
      resolveEditableProject.mockResolvedValueOnce(null);
      resolveReadableProject.mockResolvedValueOnce({
        storageOwnerId: "storage-owner",
        access: "collaborator",
      });
      setDocSnap(sharedProject({ collaboratorIds: [] }));

      await expect(
        createManualWorkEntry("builder-1", {
          title: "Late collaborator work",
          projectId: "project-1",
          visibility: "project",
        }),
      ).rejects.toThrow("Project not found or caller lacks edit authority");
      expect(mockTransaction.set).not.toHaveBeenCalled();
    });

    it("requires a linked Project for members-only visibility", async () => {
      await expect(
        createManualWorkEntry("builder-1", {
          title: "Members of nothing",
          visibility: "project",
        }),
      ).rejects.toThrow(/Project visibility needs a linked Project/u);
      expect(mockTransaction.set).not.toHaveBeenCalled();
    });

    it("refuses a collaborator publishing an entry already linked to the Project", async () => {
      resolveEditableProject.mockResolvedValueOnce(null);
      useEntryDocument();
      setDocSnap({
        exists: true,
        data: () => ({ projectId: "project-1", visibility: "project" }),
      });

      await expect(
        updateWorkEntry("builder-1", "entry-1", { visibility: "public" }),
      ).rejects.toThrow("Project not found or caller lacks edit authority");
      expect(mockTransaction.update).not.toHaveBeenCalled();
    });

    it("makes members-only work private when it is unlinked", async () => {
      useEntryDocument();
      setDocSnap({
        exists: true,
        data: () => ({ projectId: "project-1", visibility: "project" }),
      });

      await updateWorkEntry("builder-1", "entry-1", { projectId: null });

      expect(mockTransaction.update).toHaveBeenCalledWith(mockDocRef, {
        projectId: { _delete: true },
        visibility: "private",
      });
    });

    it("refuses members-only visibility on an unlinked entry", async () => {
      useEntryDocument();
      setDocSnap({ exists: true, data: () => ({ visibility: "private" }) });

      await expect(
        updateWorkEntry("builder-1", "entry-1", { visibility: "project" }),
      ).rejects.toMatchObject({ status: 400 });
      expect(mockTransaction.update).not.toHaveBeenCalled();
    });
  });

  // ── Write-trust applied at the create path ──
  describe("createManualWorkEntry — write-trust by source", () => {
    it("keeps requested visibility for a high-trust source (agent → public)", async () => {
      const { add } = mockManualCollections();

      const result = await createManualWorkEntry("builder-1", {
        title: "Public agent write",
        source: "agent",
        visibility: "public",
      });

      expect(result.visibility).toBe("public");
      expect(add).toHaveBeenCalledWith(
        mockDocRef,
        expect.objectContaining({ visibility: "public" }),
      );
    });

    it("a high-trust source is not force-flagged as a draft", async () => {
      mockManualCollections();

      const result = await createManualWorkEntry("builder-1", {
        title: "GitHub-style write",
        source: "github_commit",
        visibility: "public",
      });

      expect(result.agentDrafted).toBe(false);
    });
  });

  describe("getWorkEntries", () => {
    it("returns empty array when no entries exist", async () => {
      mockWorkEntriesQuery.get = async () => ({ docs: [], empty: true });

      mockAdminDb.collection = vi.fn(() => ({
        doc: vi.fn(() => ({
          collection: vi.fn(() => ({
            orderBy: vi.fn(() => mockWorkEntriesQuery),
          })),
        })),
      }));

      const result = await getWorkEntries("builder-1");

      expect(result).toEqual([]);
    });

    it("returns work entries ordered by createdAt desc", async () => {
      const mockOrderBy = vi.fn(() => ({
        get: async () => ({
          docs: [
            makeWorkEntryDoc("entry-1", { title: "First" }),
            makeWorkEntryDoc("entry-2", { title: "Second" }),
          ],
        }),
      }));

      mockAdminDb.collection = vi.fn(() => ({
        doc: vi.fn(() => ({
          collection: vi.fn(() => ({
            orderBy: mockOrderBy,
          })),
        })),
      }));

      const result = await getWorkEntries("builder-1");

      expect(mockOrderBy).toHaveBeenCalledWith("createdAt", "desc");
      expect(result).toHaveLength(2);
      expect(result[0].id).toBe("entry-1");
      expect(result[0].builderId).toBe("builder-1");
    });

    it("reads legacy entries while stripping retired contribution ownership", async () => {
      const mockOrderBy = vi.fn(() => ({
        get: async () => ({
          docs: [
            makeWorkEntryDoc("entry-legacy", {
              projectId: "project-1",
              externalProjectRefId: "external-1",
              contributionRequestId: "request-1",
              contributionStatus: "owner_requested",
            }),
          ],
        }),
      }));
      mockAdminDb.collection = vi.fn(() => ({
        doc: vi.fn(() => ({
          collection: vi.fn(() => ({ orderBy: mockOrderBy })),
        })),
      }));

      const [entry] = await getWorkEntries("builder-1");

      expect(entry).toMatchObject({
        id: "entry-legacy",
        projectId: "project-1",
      });
      expect(entry).not.toHaveProperty("externalProjectRefId");
      expect(entry).not.toHaveProperty("contributionRequestId");
      expect(entry).not.toHaveProperty("contributionStatus");
    });

    it("quarantines malformed legacy entries without dropping valid history", async () => {
      const quarantine = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      const mockOrderBy = vi.fn(() => ({
        get: async () => ({
          docs: [
            makeWorkEntryDoc("entry-valid-1", { title: "Valid one" }),
            makeWorkEntryDoc("entry-malformed", { occurredAt: undefined }),
            makeWorkEntryDoc("entry-valid-2", { title: "Valid two" }),
          ],
        }),
      }));
      mockAdminDb.collection = vi.fn(() => ({
        doc: vi.fn(() => ({
          collection: vi.fn(() => ({ orderBy: mockOrderBy })),
        })),
      }));

      await expect(getWorkEntries("builder-1")).resolves.toMatchObject([
        { id: "entry-valid-1", title: "Valid one" },
        { id: "entry-valid-2", title: "Valid two" },
      ]);
      expect(quarantine).toHaveBeenCalledWith(
        "[work-entries] quarantined malformed persisted WorkEntry",
        { entryId: "entry-malformed", field: "occurredAt" },
      );
      quarantine.mockRestore();
    });

    it("filters by publicOnly option", async () => {
      const mockWhere = vi.fn(() => ({
        limit: vi.fn(() => ({
          get: async () => ({ docs: [] }),
        })),
        get: async () => ({ docs: [] }),
      }));

      mockAdminDb.collection = vi.fn(() => ({
        doc: vi.fn(() => ({
          collection: vi.fn(() => ({
            orderBy: vi.fn(() => ({
              where: mockWhere,
            })),
          })),
        })),
      }));

      await getWorkEntries("builder-1", { publicOnly: true });

      expect(mockWhere).toHaveBeenCalledWith("visibility", "==", "public");
    });

    it("filters by projectId option", async () => {
      const mockWhere = vi.fn(() => ({
        limit: vi.fn(() => ({
          get: async () => ({ docs: [] }),
        })),
        get: async () => ({ docs: [] }),
      }));

      mockAdminDb.collection = vi.fn(() => ({
        doc: vi.fn(() => ({
          collection: vi.fn(() => ({
            orderBy: vi.fn(() => ({
              where: mockWhere,
            })),
          })),
        })),
      }));

      await getWorkEntries("builder-1", { projectId: "proj-123" });

      expect(mockWhere).toHaveBeenCalledWith("projectId", "==", "proj-123");
    });

    it("applies limit option", async () => {
      const mockLimit = vi.fn(() => ({
        get: async () => ({ docs: [] }),
      }));

      mockAdminDb.collection = vi.fn(() => ({
        doc: vi.fn(() => ({
          collection: vi.fn(() => ({
            orderBy: vi.fn(() => ({
              limit: mockLimit,
            })),
          })),
        })),
      }));

      await getWorkEntries("builder-1", { limit: 10 });

      expect(mockLimit).toHaveBeenCalledWith(10);
    });

    it("filters own history before the limit and returns a cursor for remaining rows", async () => {
      const docs = [
        makeWorkEntryDoc("manual-1", { source: "manual" }),
        makeWorkEntryDoc("github-1", { source: "github_commit" }),
        makeWorkEntryDoc("manual-2", { source: "manual" }),
      ];
      const query = {
        limit: vi.fn(() => ({
          get: async () => ({ docs, size: docs.length }),
        })),
      };
      mockAdminDb.collection = vi.fn(() => ({
        doc: vi.fn(() => ({
          collection: vi.fn(() => ({ orderBy: vi.fn(() => query) })),
        })),
      }));
      const page = await getOwnWorkEntriesPage("builder-1", {
        limit: 1,
        source: "github",
      });
      expect(page.entries.map((entry) => entry.id)).toEqual(["github-1"]);
      expect(page.nextCursor).toBe("github-1");
    });
  });

  describe("getAuthorizedProjectWorkEntries", () => {
    it("unions caller-owned private work with only members-visible participant work", async () => {
      resolveReadableProject.mockResolvedValue({
        storageOwnerId: "storage-owner",
        isStorageOwner: false,
        project: makeVisibilityProject("project-1", "private", {
          builderId: "storage-owner",
          coOwnerIds: ["viewer", "other-owner", "viewer"],
          collaboratorIds: ["collaborator"],
        }),
      });

      const docsByOwner: Record<string, ReturnType<typeof makeWorkEntryDoc>[]> =
        {
          "storage-owner": [
            makeWorkEntryDoc("storage-entry", {
              builderId: "forged-owner",
              projectId: "project-1",
              visibility: "public",
              occurredAt: new Date("2026-06-01T10:00:00Z"),
            }),
          ],
          viewer: [
            makeWorkEntryDoc("viewer-entry", {
              projectId: "project-1",
              occurredAt: new Date("2026-06-03T10:00:00Z"),
            }),
          ],
          "other-owner": [
            makeWorkEntryDoc("other-entry", {
              projectId: "project-1",
              visibility: "public",
              occurredAt: new Date("2026-06-02T10:00:00Z"),
            }),
          ],
          collaborator: [
            makeWorkEntryDoc("collaborator-entry", {
              projectId: "project-1",
              visibility: "private",
              occurredAt: new Date("2026-06-04T10:00:00Z"),
            }),
            makeWorkEntryDoc("collaborator-members-entry", {
              projectId: "project-1",
              visibility: "project",
              occurredAt: new Date("2026-06-05T10:00:00Z"),
            }),
          ],
        };
      const queriesByOwner: Record<string, Record<string, any>> = {};
      mockAdminDb.collection = vi.fn(() => ({
        doc: vi.fn((ownerId: string) => ({
          collection: vi.fn(() => {
            const query: Record<string, any> = {};
            query.orderBy = vi.fn(() => query);
            query.where = vi.fn(() => query);
            query.limit = vi.fn(() => query);
            query.get = vi.fn(async () => {
              const visibilityFilter = query.where.mock.calls.find(
                (call: unknown[]) => call[0] === "visibility",
              ) as [string, string, string | string[]] | undefined;
              const allowed = visibilityFilter
                ? ([] as string[]).concat(visibilityFilter[2])
                : null;
              const docs = (docsByOwner[ownerId] ?? []).filter(
                (document) =>
                  !allowed || allowed.includes(document.data().visibility),
              );
              return { docs, empty: docs.length === 0 };
            });
            queriesByOwner[ownerId] = query;
            return query;
          }),
        })),
      })) as any;

      const result = await getAuthorizedProjectWorkEntries(
        "viewer",
        "project-1",
        { limit: 10 },
      );

      expect(result.map((entry) => `${entry.builderId}/${entry.id}`)).toEqual([
        "collaborator/collaborator-members-entry",
        "viewer/viewer-entry",
        "other-owner/other-entry",
        "storage-owner/storage-entry",
      ]);
      expect(
        queriesByOwner["viewer"]?.where.mock.calls.some(
          (call: unknown[]) => call[0] === "visibility",
        ),
      ).toBe(false);
      for (const participant of [
        "storage-owner",
        "other-owner",
        "collaborator",
      ]) {
        expect(queriesByOwner[participant]?.where).toHaveBeenCalledWith(
          "visibility",
          "in",
          ["public", "project"],
        );
      }
    });

    it.each([
      [0, 1],
      [-12, 1],
      [Number.NaN, 50],
      [250.8, 100],
    ])(
      "bounds a requested history limit of %s to %s",
      async (input, expected) => {
        resolveReadableProject.mockResolvedValue({
          storageOwnerId: "viewer",
          project: makeVisibilityProject("project-1", "private", {
            builderId: "viewer",
          }),
        });
        const limit = vi.fn(() => ({
          get: vi.fn(async () => ({ docs: [], empty: true })),
        }));
        mockAdminDb.collection = vi.fn(() => ({
          doc: vi.fn(() => ({
            collection: vi.fn(() => ({
              orderBy: vi.fn(() => ({
                where: vi.fn(() => ({ limit })),
              })),
            })),
          })),
        })) as any;

        await getAuthorizedProjectWorkEntries("viewer", "project-1", {
          limit: input,
        });

        expect(limit).toHaveBeenCalledWith(expected);
      },
    );

    it("fails before reading history when the viewer lacks Project authority", async () => {
      resolveReadableProject.mockResolvedValue(null);

      await expect(
        getAuthorizedProjectWorkEntries("stranger", "project-1"),
      ).rejects.toThrow("caller lacks view authority");
    });
  });

  describe("public visibility", () => {
    it("includes public and matching link projects but excludes private and owner-hidden projects", () => {
      const visible = resolveVisibleProjectIds(
        "builder-1",
        [
          makeVisibilityProject("public", "public"),
          makeVisibilityProject("link-match", "link", {
            shareToken: "share-token",
          }),
          makeVisibilityProject("link-other", "link", {
            shareToken: "other-token",
          }),
          makeVisibilityProject("private", "private", {
            shareToken: "share-token",
          }),
          makeVisibilityProject("hidden", "public", {
            ownerPageHidden: ["builder-1"],
          }),
        ],
        "share-token",
      );

      expect([...visible]).toEqual(["public", "link-match"]);
    });

    it("returns only public entries linked to visible projects plus unlinked work", async () => {
      mockAdminDb.collection = vi.fn(() => ({
        doc: vi.fn(() => ({
          collection: vi.fn(() => ({
            orderBy: vi.fn(() => mockWorkEntriesQuery),
          })),
        })),
      }));
      mockWorkEntriesQuery.get = async () => ({
        docs: [
          makeWorkEntryDoc("hidden-entry", {
            projectId: "private-project",
            visibility: "public",
            occurredAt: { toDate: () => new Date("2024-01-01") },
          }),
          makeWorkEntryDoc("visible-entry", {
            projectId: "public-project",
            visibility: "public",
            occurredAt: { toDate: () => new Date("2024-01-03") },
          }),
          makeWorkEntryDoc("unlinked-entry", {
            visibility: "public",
            occurredAt: { toDate: () => new Date("2024-01-02") },
          }),
        ],
        empty: false,
      });

      const result = await getPublicWorkLog("builder-1", {
        visibleProjectIds: new Set(["public-project"]),
      });

      expect(result.map((entry) => entry.id)).toEqual([
        "visible-entry",
        "unlinked-entry",
      ]);
      expect(mockWorkEntriesQuery.where).toHaveBeenCalledWith(
        "visibility",
        "==",
        "public",
      );
    });

    it("never returns members-only Project work to a public reader, even on a public Project", async () => {
      mockAdminDb.collection = vi.fn(() => ({
        doc: vi.fn(() => ({
          collection: vi.fn(() => ({
            orderBy: vi.fn(() => mockWorkEntriesQuery),
          })),
        })),
      }));
      const stored = [
        makeWorkEntryDoc("members-only", {
          projectId: "public-project",
          visibility: "project",
          occurredAt: { toDate: () => new Date("2024-01-04") },
        }),
        makeWorkEntryDoc("published", {
          projectId: "public-project",
          visibility: "public",
          occurredAt: { toDate: () => new Date("2024-01-03") },
        }),
      ];
      // Honour the store's visibility filter, as Firestore would.
      mockWorkEntriesQuery.get = async () => {
        const filter = mockWorkEntriesQuery.where.mock.calls.find(
          (call: unknown[]) => call[0] === "visibility",
        ) as [string, string, string] | undefined;
        const docs = stored.filter(
          (document) => !filter || document.data().visibility === filter[2],
        );
        return { docs, empty: docs.length === 0 };
      };

      const result = await getPublicWorkLog("builder-1", {
        visibleProjectIds: new Set(["public-project"]),
      });
      const projectWork = await getWorkEntries("builder-1", {
        projectId: "public-project",
        publicOnly: true,
      });

      expect(result.map((entry) => entry.id)).toEqual(["published"]);
      expect(projectWork.map((entry) => entry.id)).toEqual(["published"]);
    });

    it("propagates an unavailable public log instead of asserting valid emptiness", async () => {
      mockWorkEntriesQuery.get = async () => {
        throw new Error("index is building");
      };

      await expect(
        getPublicWorkLog("builder-1", { visibleProjectIds: new Set() }),
      ).rejects.toThrow("index is building");
    });
  });

  describe("updateWorkEntry", () => {
    it("rejects malformed update fields before entering a transaction", async () => {
      await expect(
        updateWorkEntry("builder-1", "entry-1", {
          title: "",
        }),
      ).rejects.toThrow();

      expect(resolveEditableProject).not.toHaveBeenCalled();
      expect(runTransactionSpy).not.toHaveBeenCalled();
      expect(mockTransaction.update).not.toHaveBeenCalled();
    });

    it("updates entry with provided fields", async () => {
      mockAdminDb.collection = vi.fn(() => ({
        doc: vi.fn(() => ({
          collection: vi.fn(() => ({
            doc: vi.fn(() => mockDocRef),
          })),
        })),
      }));

      await updateWorkEntry("builder-1", "entry-1", {
        annotation: "Updated note",
        visibility: "private",
      });

      expect(mockTransaction.update).toHaveBeenCalledWith(mockDocRef, {
        annotation: "Updated note",
        visibility: "private",
      });
      expect(runTransactionSpy).toHaveBeenCalledTimes(1);
    });

    it("removes a Project link without updating any Project", async () => {
      mockAdminDb.collection = vi.fn((name: string) => {
        if (name !== "builders") {
          return {};
        }
        return {
          doc: vi.fn(() => ({
            collection: vi.fn((subName: string) => {
              if (subName === "workEntries") {
                return { doc: vi.fn(() => mockDocRef) };
              }
              return { doc: vi.fn(() => mockDocRef) };
            }),
          })),
        };
      });

      await updateWorkEntry("builder-1", "entry-1", { projectId: null });

      expect(mockTransaction.update).toHaveBeenCalledTimes(1);
      expect(mockTransaction.update).toHaveBeenCalledWith(mockDocRef, {
        projectId: { _delete: true },
      });
    });

    it("updates the linked Project activity timestamp", async () => {
      mockAdminDb.collection = vi.fn((name: string) => {
        if (name !== "builders") {
          return {};
        }
        return {
          doc: vi.fn(() => ({
            collection: vi.fn((subName: string) => {
              if (subName === "workEntries") {
                return { doc: vi.fn(() => mockDocRef) };
              }
              return { doc: vi.fn(() => mockDocRef) };
            }),
          })),
        };
      });

      await updateWorkEntry("builder-1", "entry-1", {
        projectId: "project-1",
      });

      expect(mockTransaction.update).toHaveBeenCalledTimes(2);
      expect(mockTransaction.update).toHaveBeenLastCalledWith(mockDocRef, {
        lastActiveAt: "SERVER_TIMESTAMP",
      });
      expect(runTransactionSpy).toHaveBeenCalledTimes(1);
    });

    it("rejects changing a Project link the caller cannot edit before updating the entry", async () => {
      resolveEditableProject.mockResolvedValueOnce(null);

      mockAdminDb.collection = vi.fn(() => ({
        doc: vi.fn(() => ({
          collection: vi.fn(() => ({
            doc: vi.fn(() => mockDocRef),
          })),
        })),
      }));

      await expect(
        updateWorkEntry("builder-1", "entry-1", {
          projectId: "project-owned-by-someone-else",
        }),
      ).rejects.toThrow("Project not found or caller lacks edit authority");
      expect(mockTransaction.update).not.toHaveBeenCalled();
      expect(runTransactionSpy).not.toHaveBeenCalled();
    });

    it("does not split an entry update from linked Project recency on transaction failure", async () => {
      mockManualCollections();
      failNextTransaction(new Error("Transaction write failed"));

      await expect(
        updateWorkEntry("builder-1", "entry-1", {
          annotation: "Atomic note",
          projectId: "project-1",
        }),
      ).rejects.toThrow("Transaction write failed");
      expect(mockTransaction.update).toHaveBeenCalledTimes(2);
      expect(runTransactionSpy).toHaveBeenCalledTimes(1);
    });

    it("deletes only the requested work entry after transactionally rechecking the Builder", async () => {
      mockAdminDb.collection = vi.fn(() => ({
        doc: vi.fn(() => ({
          collection: vi.fn(() => ({
            doc: vi.fn(() => mockDocRef),
          })),
        })),
      }));

      await deleteWorkEntry("builder-1", "entry-1");

      expect(mockTransaction.delete).toHaveBeenCalledWith(mockDocRef);
      expect(runTransactionSpy).toHaveBeenCalledTimes(1);
    });

    it("does not delete work after the acting Builder begins deletion", async () => {
      setDocSnap({
        id: "builder-1",
        exists: true,
        data: () => ({ status: "deleting" }),
      });

      await expect(deleteWorkEntry("builder-1", "entry-1")).rejects.toThrow(
        "Builder not found or account is disabled",
      );

      expect(mockTransaction.delete).not.toHaveBeenCalled();
    });
  });
});
