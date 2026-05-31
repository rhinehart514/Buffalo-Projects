import { describe, it, expect, vi, beforeEach } from "vitest";

// ── Hoisted mocks ────────────────────────────────────────────────────
const { mockAdminDb, mockFieldValue, mockWorkEntriesQuery } = vi.hoisted(() => {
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

  return {
    mockAdminDb: _mockAdminDb,
    mockFieldValue: _mockFieldValue,
    mockWorkEntriesQuery: _mockQuery,
    mockCollectionRef: _mockCollectionRef,
    mockDocRef: _mockDocRef,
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

vi.mock("@/services/rawWorkEventService", () => ({
  createRawWorkEventIdempotent: vi.fn(async () => ({
    id: "raw-event-1",
    created: true,
  })),
}));

// ── Import under test ────────────────────────────────────────────────
import {
  createWorkEntryIdempotent,
  createWorkEntriesFromCommits,
  createWorkEntriesFromReleases,
  createManualWorkEntry,
  getWorkEntries,
  updateWorkEntry,
} from "../workEntryService";
import { createRawWorkEventIdempotent } from "@/services/rawWorkEventService";

// ── Helpers ──────────────────────────────────────────────────────────
function makeWorkEntryDoc(id: string, data: Record<string, any>) {
  return {
    id,
    data: () => ({
      ...data,
      occurredAt: { toDate: () => new Date("2024-01-01") },
      createdAt: { toDate: () => new Date("2024-01-01") },
    }),
  };
}

// ── Tests ────────────────────────────────────────────────────────────
describe("workEntryService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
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
      // Mock that existing entry is found
      mockWorkEntriesQuery.get = async () => ({
        docs: [{ id: "existing" }],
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
    });

    it("creates work entries for new commits", async () => {
      mockWorkEntriesQuery.get = async () => ({ docs: [], empty: true });

      const mockAdd = vi.fn(async () => ({ id: "new-id" }));
      mockAdminDb.collection("builders").doc().collection = vi.fn(() => ({
        where: vi.fn(() => mockWorkEntriesQuery),
        add: mockAdd,
      }));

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
      expect(mockAdd).toHaveBeenCalledWith(
        expect.objectContaining({
          source: "github_commit",
          title: "Add feature",
          visibility: "public",
          githubData: expect.objectContaining({
            sha: "abc1234",
            repoName: "user/project",
          }),
        }),
      );
    });

    it("matches commit to project by repo URL", async () => {
      mockWorkEntriesQuery.get = async () => ({ docs: [], empty: true });

      const mockAdd = vi.fn(async () => ({ id: "new-id" }));
      mockAdminDb.collection("builders").doc().collection = vi.fn(() => ({
        where: vi.fn(() => mockWorkEntriesQuery),
        add: mockAdd,
      }));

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

      expect(mockAdd).toHaveBeenCalledWith(
        expect.objectContaining({
          projectId: "proj-1",
        }),
      );
    });
  });

  describe("createWorkEntriesFromReleases", () => {
    it("returns 0 when releases array is empty", async () => {
      const result = await createWorkEntriesFromReleases("builder-1", [], []);

      expect(result).toBe(0);
    });

    it("creates work entries for new releases", async () => {
      mockWorkEntriesQuery.get = async () => ({ docs: [], empty: true });

      const mockAdd = vi.fn(async () => ({ id: "new-id" }));
      mockAdminDb.collection("builders").doc().collection = vi.fn(() => ({
        where: vi.fn(() => ({
          where: vi.fn(() => mockWorkEntriesQuery),
        })),
        add: mockAdd,
      }));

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
      expect(mockAdd).toHaveBeenCalledWith(
        expect.objectContaining({
          source: "github_release",
          title: "Version 1.0",
          githubData: expect.objectContaining({
            releaseTag: "v1.0.0",
            releaseName: "Version 1.0",
          }),
        }),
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

    it("returns the existing entry when a retry reuses the same raw event", async () => {
      vi.mocked(createRawWorkEventIdempotent).mockResolvedValueOnce({
        id: "raw-event-existing",
        created: false,
      } as any);

      const mockAdd = vi.fn(async () => ({ id: "should-not-create" }));
      const mockGet = vi.fn(async () => ({
        empty: false,
        docs: [
          makeWorkEntryDoc("existing-entry-id", {
            source: "mcp",
            title: "Existing MCP work",
            visibility: "private",
          }),
        ],
      }));

      mockAdminDb.collection = vi.fn((name: string) => {
        if (name === "builders") {
          return {
            doc: vi.fn(() => ({
              collection: vi.fn((subName: string) => {
                if (subName === "workEntries") {
                  return {
                    add: mockAdd,
                    where: vi.fn(() => ({
                      limit: vi.fn(() => ({ get: mockGet })),
                    })),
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
        title: "Existing MCP work",
        source: "mcp",
        sourceRef: "mcp:stable-op",
      });

      expect(result.id).toBe("existing-entry-id");
      expect(result.title).toBe("Existing MCP work");
      expect(mockGet).toHaveBeenCalled();
      expect(mockAdd).not.toHaveBeenCalled();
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
  });
});
