import { describe, it, expect, vi, beforeEach } from "vitest";

// ── Hoisted mocks ────────────────────────────────────────────────────
const {
  mockAdminDb,
  mockFieldValue,
  mockWorkEntriesQuery,
  mockCollectionRef,
  mockDocRef,
  resolveEditableProject,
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

  const _mockAdminDb = {
    collection: vi.fn((name: string) => {
      if (name === "builders") {
        return _mockBuildersCollection;
      }
      return {};
    }),
  };

  const _resolveEditableProject = vi.fn();

  return {
    mockAdminDb: _mockAdminDb,
    mockFieldValue: _mockFieldValue,
    mockWorkEntriesQuery: _mockQuery,
    mockCollectionRef: _mockCollectionRef,
    mockDocRef: _mockDocRef,
    resolveEditableProject: _resolveEditableProject,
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
const {
  createWorkEntryIdempotent,
  createWorkEntriesFromCommits,
  createWorkEntriesFromReleases,
  createManualWorkEntry,
  resolveVisibleProjectIds,
  getPublicWorkLog,
  getWorkEntries,
  getAuthorizedProjectWorkEntries,
  updateWorkEntry,
  deleteWorkEntry,
} = await import("../workEntryService");
import type { Project } from "@/types/domain";

// Wire the standard workEntries/projects collection mock for createManualWorkEntry.
function mockManualCollections(opts?: {
  add?: (...args: any[]) => Promise<any>;
  projectUpdate?: (...args: any[]) => Promise<any>;
}) {
  const add = opts?.add ?? vi.fn(async () => ({ id: "entry-id" }));
  const projectUpdate = opts?.projectUpdate ?? vi.fn(async () => {});
  mockAdminDb.collection = vi.fn((name: string) => {
    if (name === "builders") {
      return {
        doc: vi.fn(() => ({
          collection: vi.fn((subName: string) => {
            if (subName === "workEntries") {
              return { add, doc: mockCollectionRef.doc };
            }
            if (subName === "projects") {
              return { doc: vi.fn(() => ({ update: projectUpdate })) };
            }
            return {};
          }),
        })),
      };
    }
    return {};
  }) as any;
  return { add, projectUpdate };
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
    mockWorkEntriesQuery.get = async () => ({ docs: [], empty: true });
    setDocSnap({ exists: false });
    mockDocRef.create.mockResolvedValue(undefined);
    mockCollectionRef.doc.mockImplementation(() => mockDocRef);
  });

  describe("createWorkEntryIdempotent", () => {
    it("creates a new work entry with deterministic id", async () => {
      const mockCreate = vi.fn(async () => {});
      mockAdminDb.collection("builders").doc().collection().doc = vi.fn(() => ({
        create: mockCreate,
      }));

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
    });

    it("returns created: false when entry already exists", async () => {
      const mockCreate = vi.fn(async () => {
        const error: any = new Error("Already exists");
        error.code = "already-exists";
        throw error;
      });
      mockAdminDb.collection("builders").doc().collection().doc = vi.fn(() => ({
        create: mockCreate,
      }));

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
    });

    it("handles numeric error code 6 (already-exists)", async () => {
      const mockCreate = vi.fn(async () => {
        const error: any = new Error("Document exists");
        error.code = 6;
        throw error;
      });
      mockAdminDb.collection("builders").doc().collection().doc = vi.fn(() => ({
        create: mockCreate,
      }));

      const result = await createWorkEntryIdempotent("builder-1", "ref", {
        source: "manual",
        title: "Test",
        visibility: "public",
      });

      expect(result.created).toBe(false);
    });

    it("throws on unexpected errors", async () => {
      const mockCreate = vi.fn(async () => {
        throw new Error("Network error");
      });
      mockAdminDb.collection("builders").doc().collection().doc = vi.fn(() => ({
        create: mockCreate,
      }));

      await expect(
        createWorkEntryIdempotent("builder-1", "ref", {
          source: "manual",
          title: "Test",
          visibility: "public",
        }),
      ).rejects.toThrow("Network error");
    });
  });

  describe("createWorkEntriesFromCommits", () => {
    it("returns 0 when commits array is empty", async () => {
      const result = await createWorkEntriesFromCommits("builder-1", [], []);

      expect(result).toBe(0);
    });

    it("skips commits without SHA", async () => {
      const commits = [
        { message: "Test", date: "2024-01-01", repo: "test/repo", sha: "" },
      ];

      const result = await createWorkEntriesFromCommits(
        "builder-1",
        commits,
        [],
      );

      expect(result).toBe(0);
    });

    it("skips duplicate commits (dedup by SHA)", async () => {
      mockWorkEntriesQuery.get = async () => ({
        docs: [{ id: "legacy-entry" }],
        empty: false,
      });

      const commits = [
        {
          message: "Existing commit",
          date: "2024-01-01",
          repo: "test/repo",
          sha: "abc1234",
        },
      ];

      const result = await createWorkEntriesFromCommits(
        "builder-1",
        commits,
        [],
      );

      expect(result).toBe(0);
      expect(mockDocRef.create).not.toHaveBeenCalled();
    });

    it("creates work entries for new commits", async () => {
      const commits = [
        {
          message: "Add feature\n\nMore details",
          date: "2024-01-15T10:00:00Z",
          repo: "user/project",
          sha: "abc1234567890",
        },
      ];

      const result = await createWorkEntriesFromCommits(
        "builder-1",
        commits,
        [],
      );

      expect(result).toBe(1);
      expect(mockDocRef.create).toHaveBeenCalledWith(
        expect.objectContaining({
          source: "github_commit",
          title: "Add feature",
          visibility: "private",
          occurredAt: new Date("2024-01-15T10:00:00Z"),
          githubData: expect.objectContaining({
            sha: "abc1234",
            repoName: "user/project",
          }),
        }),
      );
    });

    it("matches commit to project by repo URL", async () => {
      const commits = [
        {
          message: "Commit",
          date: "2024-01-15",
          repo: "user/my-project",
          sha: "def456",
          repoUrl: "https://github.com/user/my-project",
        },
      ];

      const projects = [
        {
          id: "proj-1",
          githubRepoUrl: "https://github.com/user/my-project",
        },
      ];

      await createWorkEntriesFromCommits("builder-1", commits, projects as any);

      expect(mockDocRef.create).toHaveBeenCalledWith(
        expect.objectContaining({
          projectId: "proj-1",
        }),
      );
    });

    it("skips commits with malformed provider dates", async () => {
      const result = await createWorkEntriesFromCommits(
        "builder-1",
        [
          {
            message: "Bad timestamp",
            date: "not-a-date",
            repo: "user/project",
            sha: "bad-date-sha",
          },
        ],
        [],
      );

      expect(result).toBe(0);
      expect(mockDocRef.create).not.toHaveBeenCalled();
    });
  });

  describe("createWorkEntriesFromReleases", () => {
    it("returns 0 when releases array is empty", async () => {
      const result = await createWorkEntriesFromReleases("builder-1", [], []);

      expect(result).toBe(0);
    });

    it("creates work entries for new releases", async () => {
      const releases = [
        {
          tag: "v1.0.0",
          name: "Version 1.0",
          date: "2024-02-01T10:00:00Z",
          repo: "user/project",
        },
      ];

      const result = await createWorkEntriesFromReleases(
        "builder-1",
        releases,
        [],
      );

      expect(result).toBe(1);
      expect(mockDocRef.create).toHaveBeenCalledWith(
        expect.objectContaining({
          source: "github_release",
          title: "Version 1.0",
          visibility: "private",
          occurredAt: new Date("2024-02-01T10:00:00Z"),
          githubData: expect.objectContaining({
            releaseTag: "v1.0.0",
            releaseName: "Version 1.0",
          }),
        }),
      );
    });

    it("skips releases already represented by a legacy work entry", async () => {
      mockWorkEntriesQuery.get = async () => ({
        docs: [{ id: "legacy-release" }],
        empty: false,
      });

      const result = await createWorkEntriesFromReleases(
        "builder-1",
        [
          {
            tag: "v1.0.0",
            name: "Existing release",
            date: "2024-02-01T10:00:00Z",
            repo: "user/project",
          },
        ],
        [],
      );

      expect(result).toBe(0);
      expect(mockDocRef.create).not.toHaveBeenCalled();
    });

    it("skips releases with malformed provider dates", async () => {
      const result = await createWorkEntriesFromReleases(
        "builder-1",
        [
          {
            tag: "v-bad",
            name: "Bad release",
            date: "not-a-date",
            repo: "user/project",
          },
        ],
        [],
      );

      expect(result).toBe(0);
      expect(mockDocRef.create).not.toHaveBeenCalled();
    });

    it("uses a deterministic provider ref for release retries", async () => {
      mockWorkEntriesQuery.get = async () => ({ docs: [], empty: true });
      mockDocRef.create.mockRejectedValueOnce(
        Object.assign(new Error("exists"), { code: "already-exists" }),
      );

      const result = await createWorkEntriesFromReleases(
        "builder-1",
        [
          {
            tag: "v1.0.0",
            name: "Version 1.0",
            date: "2024-02-01T10:00:00Z",
            repo: "user/project",
          },
        ],
        [],
      );

      expect(result).toBe(0);
      expect(mockCollectionRef.doc).toHaveBeenCalledWith(
        "builder-1-github_release-user/project:v1.0.0",
      );
    });
  });

  describe("createManualWorkEntry", () => {
    it("creates manual work entry with required fields", async () => {
      const mockAdd = vi.fn(async () => ({ id: "manual-entry-id" }));
      const mockProjectUpdate = vi.fn(async () => {});

      mockAdminDb.collection = vi.fn((name: string) => {
        if (name === "builders") {
          return {
            doc: vi.fn(() => ({
              collection: vi.fn((subName: string) => {
                if (subName === "workEntries") {
                  return { add: mockAdd };
                }
                if (subName === "projects") {
                  return {
                    doc: vi.fn(() => ({ update: mockProjectUpdate })),
                  };
                }
                return {};
              }),
            })),
          };
        }
        return {};
      });

      const result = await createManualWorkEntry("builder-1", {
        title: "Wrote documentation",
      });

      expect(result.id).toBe("manual-entry-id");
      expect(result.source).toBe("manual");
      expect(result.title).toBe("Wrote documentation");
      expect(mockAdd).toHaveBeenCalled();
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
      expect(mockDocRef.create).toHaveBeenCalledWith(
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
      mockDocRef.create.mockRejectedValueOnce(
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
      expect(mockDocRef.create).not.toHaveBeenCalled();
    });

    it("updates project lastActiveAt when projectId is provided", async () => {
      const mockAdd = vi.fn(async () => ({ id: "entry-id" }));
      const mockProjectUpdate = vi.fn(async () => {});

      mockAdminDb.collection = vi.fn((name: string) => {
        if (name === "builders") {
          return {
            doc: vi.fn(() => ({
              collection: vi.fn((subName: string) => {
                if (subName === "workEntries") {
                  return { add: mockAdd };
                }
                if (subName === "projects") {
                  return {
                    doc: vi.fn(() => ({ update: mockProjectUpdate })),
                  };
                }
                return {};
              }),
            })),
          };
        }
        return {};
      });

      await createManualWorkEntry("builder-1", {
        title: "Work on project",
        projectId: "proj-123",
      });

      expect(mockProjectUpdate).toHaveBeenCalledWith({
        lastActiveAt: "SERVER_TIMESTAMP",
      });
    });

    it("rejects a Project link the caller cannot edit before writing", async () => {
      resolveEditableProject.mockResolvedValueOnce(null);

      await expect(
        createManualWorkEntry("builder-1", {
          title: "Unauthorized project work",
          projectId: "project-owned-by-someone-else",
        }),
      ).rejects.toThrow("Project not found or caller lacks edit authority");

      expect(mockCollectionRef.add).not.toHaveBeenCalled();
    });

    it("propagates a linked Project update failure after the entry is written", async () => {
      const add = vi.fn(async () => ({ id: "entry-before-project-failure" }));
      const projectUpdate = vi.fn(async () => {
        throw new Error("Project write failed");
      });
      mockManualCollections({ add, projectUpdate });

      await expect(
        createManualWorkEntry("builder-1", {
          title: "Partial write",
          projectId: "project-1",
        }),
      ).rejects.toThrow("Project write failed");
      expect(add).toHaveBeenCalledTimes(1);
      expect(projectUpdate).toHaveBeenCalledTimes(1);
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
  });

  describe("getAuthorizedProjectWorkEntries", () => {
    it("unions caller-owned private work with only deliberately public participant work", async () => {
      resolveEditableProject.mockResolvedValue({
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
              const publicOnly = query.where.mock.calls.some(
                (call: unknown[]) =>
                  call[0] === "visibility" && call[2] === "public",
              );
              const docs = (docsByOwner[ownerId] ?? []).filter(
                (document) =>
                  !publicOnly || document.data().visibility === "public",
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
        "viewer/viewer-entry",
        "other-owner/other-entry",
        "storage-owner/storage-entry",
      ]);
      expect(queriesByOwner["viewer"]?.where).not.toHaveBeenCalledWith(
        "visibility",
        "==",
        "public",
      );
      for (const participant of [
        "storage-owner",
        "other-owner",
        "collaborator",
      ]) {
        expect(queriesByOwner[participant]?.where).toHaveBeenCalledWith(
          "visibility",
          "==",
          "public",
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
        resolveEditableProject.mockResolvedValue({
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
      resolveEditableProject.mockResolvedValue(null);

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

    it("degrades to an empty public log when the work-entry query fails", async () => {
      mockWorkEntriesQuery.get = async () => {
        throw new Error("index is building");
      };

      await expect(
        getPublicWorkLog("builder-1", { visibleProjectIds: new Set() }),
      ).resolves.toEqual([]);
    });
  });

  describe("updateWorkEntry", () => {
    it("updates entry with provided fields", async () => {
      const mockUpdate = vi.fn(async () => {});

      mockAdminDb.collection = vi.fn(() => ({
        doc: vi.fn(() => ({
          collection: vi.fn(() => ({
            doc: vi.fn(() => ({
              update: mockUpdate,
            })),
          })),
        })),
      }));

      await updateWorkEntry("builder-1", "entry-1", {
        annotation: "Updated note",
        visibility: "private",
      });

      expect(mockUpdate).toHaveBeenCalledWith({
        annotation: "Updated note",
        visibility: "private",
      });
    });

    it("removes a Project link without updating any Project", async () => {
      const mockUpdate = vi.fn(async () => {});
      const mockProjectUpdate = vi.fn(async () => {});

      mockAdminDb.collection = vi.fn((name: string) => {
        if (name !== "builders") {
          return {};
        }
        return {
          doc: vi.fn(() => ({
            collection: vi.fn((subName: string) => {
              if (subName === "workEntries") {
                return { doc: vi.fn(() => ({ update: mockUpdate })) };
              }
              return {
                doc: vi.fn(() => ({ update: mockProjectUpdate })),
              };
            }),
          })),
        };
      });

      await updateWorkEntry("builder-1", "entry-1", { projectId: null });

      expect(mockUpdate).toHaveBeenCalledWith({ projectId: { _delete: true } });
      expect(mockProjectUpdate).not.toHaveBeenCalled();
    });

    it("updates the linked Project activity timestamp", async () => {
      const mockUpdate = vi.fn(async () => {});
      const mockProjectUpdate = vi.fn(async () => {});

      mockAdminDb.collection = vi.fn((name: string) => {
        if (name !== "builders") {
          return {};
        }
        return {
          doc: vi.fn(() => ({
            collection: vi.fn((subName: string) => {
              if (subName === "workEntries") {
                return { doc: vi.fn(() => ({ update: mockUpdate })) };
              }
              return {
                doc: vi.fn(() => ({ update: mockProjectUpdate })),
              };
            }),
          })),
        };
      });

      await updateWorkEntry("builder-1", "entry-1", {
        projectId: "project-1",
      });

      expect(mockProjectUpdate).toHaveBeenCalledWith({
        lastActiveAt: "SERVER_TIMESTAMP",
      });
    });

    it("rejects changing a Project link the caller cannot edit before updating the entry", async () => {
      resolveEditableProject.mockResolvedValueOnce(null);
      const mockUpdate = vi.fn(async () => {});

      mockAdminDb.collection = vi.fn(() => ({
        doc: vi.fn(() => ({
          collection: vi.fn(() => ({
            doc: vi.fn(() => ({ update: mockUpdate })),
          })),
        })),
      }));

      await expect(
        updateWorkEntry("builder-1", "entry-1", {
          projectId: "project-owned-by-someone-else",
        }),
      ).rejects.toThrow("Project not found or caller lacks edit authority");
      expect(mockUpdate).not.toHaveBeenCalled();
    });

    it("deletes only the requested work entry", async () => {
      const mockDelete = vi.fn(async () => {});

      mockAdminDb.collection = vi.fn(() => ({
        doc: vi.fn(() => ({
          collection: vi.fn(() => ({
            doc: vi.fn(() => ({ delete: mockDelete })),
          })),
        })),
      }));

      await deleteWorkEntry("builder-1", "entry-1");

      expect(mockDelete).toHaveBeenCalledTimes(1);
    });
  });
});
