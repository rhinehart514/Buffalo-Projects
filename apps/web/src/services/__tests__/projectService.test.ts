import { describe, it, expect, vi, beforeEach } from "vitest";

// ── Hoisted mocks ────────────────────────────────────────────────────
const {
  mockFieldValue,
  mockDocRef,
  mockCountRef,
  collectionSpy,
  collectionGroupSpy,
  whereSpy,
  orderBySpy,
  setSnap,
  setDocSnap,
} = vi.hoisted(() => {
  const _mockFieldValue = {
    serverTimestamp: () => "SERVER_TIMESTAMP",
    arrayUnion: (...args: unknown[]) => ({ _arrayUnion: args }),
    arrayRemove: (...args: unknown[]) => ({ _arrayRemove: args }),
    delete: () => ({ _delete: true }),
  };

  let _docSnap: any = { exists: false, data: () => ({}) };
  let _countValue = 0;

  const _mockCountRef = {
    get: async () => ({ data: () => ({ count: _countValue }) }),
  };

  // Shared mutable snap that get() returns
  let _snap: any = { docs: [], empty: true };

  // Chainable query for subcollections
  const _subQ: Record<string, any> = {};

  const _whereSpy = vi.fn((..._args: any[]) => _subQ);
  const _orderBySpy = vi.fn((..._args: any[]) => _subQ);
  const _limitSpy = vi.fn((..._args: any[]) => _subQ);

  // Project doc ref (for .doc(projectId) on the projects subcollection)
  const _mockDocRef: Record<string, any> = {
    id: "mock-project-id",
    get: async () => _docSnap,
    set: vi.fn(async () => {}),
    update: vi.fn(async () => {}),
    delete: vi.fn(async () => {}),
  };

  _subQ.where = _whereSpy;
  _subQ.orderBy = _orderBySpy;
  _subQ.limit = _limitSpy;
  _subQ.get = async () => _snap;
  _subQ.doc = (..._args: any[]) => _mockDocRef;
  _subQ.count = () => _mockCountRef;

  // Builder doc ref (for .doc(builderId) which has .collection("projects"))
  const _mockBuilderDocRef: Record<string, any> = {
    id: "mock-builder-id",
    collection: (..._args: any[]) => _subQ,
  };

  // Top-level query for builders collection
  const _topQ: Record<string, any> = {
    doc: (..._args: any[]) => _mockBuilderDocRef,
  };

  const _collectionSpy = vi.fn((..._args: any[]) => _topQ);
  const _collectionGroupSpy = vi.fn((..._args: any[]) => _subQ);

  return {
    mockFieldValue: _mockFieldValue,
    mockDocRef: _mockDocRef,
    mockCountRef: _mockCountRef,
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
    setCount: (n: number) => {
      _countValue = n;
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
  },
}));

vi.mock("@/lib/tokenEncryption", () => ({
  encryptField: (value: string, _key: string) => `encrypted:${value}`,
  decryptField: (value: string, _key: string) => {
    if (value.startsWith("encrypted:")) {
      return value.replace("encrypted:", "");
    }
    throw new Error("Cannot decrypt");
  },
}));

vi.mock("nanoid", () => ({
  nanoid: () => "test-share-token-21ch",
}));

// ── Import under test ────────────────────────────────────────────────
import {
  getProjects,
  getProject,
  resolveEditableProject,
  setOwnerProjectSettings,
  createProject,
  updateProject,
  deleteProject,
} from "../projectService";

// ── Helpers ──────────────────────────────────────────────────────────
function makeProjectDoc(id: string, data: Record<string, any>) {
  return {
    id,
    exists: true,
    data: () => data,
    ref: {
      parent: {
        parent: { id: "builder-123" },
      },
    },
  };
}

function makeProjectData(overrides: Record<string, any> = {}) {
  return {
    title: "Test Project",
    description: "A test project description",
    privacy: "private",
    projectUrl: "https://example.com",
    githubRepoUrl: "https://github.com/test/repo",
    coverImageUrl: null,
    metricLabel: null,
    metricValue: null,
    order: 0,
    createdAt: { toDate: () => new Date("2024-01-01") },
    lastActiveAt: { toDate: () => new Date("2024-01-02") },
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  setSnap({ docs: [], empty: true });
  setDocSnap({ exists: false, data: () => ({}) });
});

// =====================================================================
// getProjects
// =====================================================================
describe("getProjects", () => {
  it("returns empty array when no projects", async () => {
    setSnap({ docs: [], empty: true });

    const result = await getProjects("builder-1");

    expect(result).toEqual([]);
    expect(orderBySpy).toHaveBeenCalledWith("order", "asc");
  });

  it("returns all projects for builder", async () => {
    setSnap({
      docs: [
        makeProjectDoc(
          "proj-1",
          makeProjectData({ title: "Project 1", order: 0 }),
        ),
        makeProjectDoc(
          "proj-2",
          makeProjectData({ title: "Project 2", order: 1 }),
        ),
      ],
      empty: false,
    });

    const result = await getProjects("builder-1");

    expect(result).toHaveLength(2);
    expect(result[0].id).toBe("proj-1");
    expect(result[0].title).toBe("Project 1");
    expect(result[1].id).toBe("proj-2");
    expect(result[1].title).toBe("Project 2");
  });

  it("decrypts description for encrypted projects", async () => {
    setSnap({
      docs: [
        makeProjectDoc(
          "proj-enc",
          makeProjectData({
            title: "Encrypted Project",
            description: "encrypted:secret stuff",
            privacy: "encrypted",
          }),
        ),
      ],
      empty: false,
    });

    const result = await getProjects("builder-1");

    expect(result[0].description).toBe("secret stuff");
  });

  it("handles decryption failure gracefully", async () => {
    setSnap({
      docs: [
        makeProjectDoc(
          "proj-enc",
          makeProjectData({
            title: "Corrupted Project",
            description: "corrupted-not-encrypted",
            privacy: "encrypted",
          }),
        ),
      ],
      empty: false,
    });

    const result = await getProjects("builder-1");

    expect(result[0].description).toBe("[encrypted — unable to decrypt]");
  });

  it("quarantines a malformed legacy row without hiding valid Projects", async () => {
    const quarantine = vi.spyOn(console, "error").mockImplementation(() => {});
    setSnap({
      docs: [
        makeProjectDoc("proj-valid-1", makeProjectData({ title: "Valid one" })),
        makeProjectDoc(
          "proj-malformed",
          makeProjectData({ lastActiveAt: undefined }),
        ),
        makeProjectDoc("proj-valid-2", makeProjectData({ title: "Valid two" })),
      ],
      empty: false,
    });

    await expect(getProjects("builder-1")).resolves.toMatchObject([
      { id: "proj-valid-1", title: "Valid one" },
      { id: "proj-valid-2", title: "Valid two" },
    ]);
    expect(quarantine).toHaveBeenCalledWith(
      "[projects] quarantined malformed persisted Project",
      { projectId: "proj-malformed", field: "lastActiveAt" },
    );
    quarantine.mockRestore();
  });
});

// =====================================================================
// getProject
// =====================================================================
describe("getProject", () => {
  it("returns null when project does not exist", async () => {
    setDocSnap({ exists: false });

    const result = await getProject("builder-1", "nonexistent");

    expect(result).toBeNull();
  });

  it("returns project when found", async () => {
    setDocSnap({
      exists: true,
      id: "proj-123",
      data: () => makeProjectData({ title: "My Project" }),
    });

    const result = await getProject("builder-1", "proj-123");

    expect(result).toMatchObject({
      id: "proj-123",
      builderId: "builder-1",
      title: "My Project",
      privacy: "private",
    });
  });

  it("uses path identity rather than conflicting document identity", async () => {
    setDocSnap({
      exists: true,
      id: "proj-path",
      data: () =>
        makeProjectData({
          id: "forged-project-id",
          builderId: "forged-builder-id",
        }),
    });

    await expect(
      getProject("builder-path", "proj-path"),
    ).resolves.toMatchObject({
      id: "proj-path",
      builderId: "builder-path",
    });
  });

  it("quarantines a Project with no stored recency instead of fabricating it", async () => {
    const quarantine = vi.spyOn(console, "error").mockImplementation(() => {});
    setDocSnap({
      exists: true,
      id: "proj-corrupt",
      data: () => makeProjectData({ lastActiveAt: undefined }),
    });

    await expect(getProject("builder-1", "proj-corrupt")).resolves.toBeNull();
    expect(quarantine).toHaveBeenCalledWith(
      "[projects] quarantined malformed persisted Project",
      { projectId: "proj-corrupt", field: "lastActiveAt" },
    );
    quarantine.mockRestore();
  });

  it("includes all project fields", async () => {
    setDocSnap({
      exists: true,
      id: "proj-full",
      data: () =>
        makeProjectData({
          title: "Full Project",
          description: "Full description",
          projectUrl: "https://myproject.com",
          githubRepoUrl: "https://github.com/me/project",
          shareToken: "share-abc",
          coverImageUrl: "https://cdn.com/cover.jpg",
          metricLabel: "Users",
          metricValue: "1000",
          projectUrlStatus: "live",
        }),
    });

    const result = await getProject("builder-1", "proj-full");

    expect(result).toMatchObject({
      title: "Full Project",
      description: "Full description",
      projectUrl: "https://myproject.com",
      githubRepoUrl: "https://github.com/me/project",
      shareToken: "share-abc",
      coverImageUrl: "https://cdn.com/cover.jpg",
      metricLabel: "Users",
      metricValue: "1000",
      projectUrlStatus: "live",
    });
  });

  it("strips retired Project keys while preserving live evidence bindings", async () => {
    setDocSnap({
      exists: true,
      id: "proj-legacy",
      data: () =>
        makeProjectData({
          applicationAssets: { resumeBullet: "Retired application copy" },
          evidenceBindings: {
            githubRepo: "builder/project",
            customUrls: ["https://example.com/proof"],
            squareCatalogCategory: "retired-category",
            instagramHandle: "retired-handle",
            substackUrl: "https://retired.example.com",
          },
        }),
    });

    const result = await getProject("builder-1", "proj-legacy");

    expect(result).not.toHaveProperty("applicationAssets");
    expect(result?.evidenceBindings).toEqual({
      githubRepo: "builder/project",
      customUrls: ["https://example.com/proof"],
    });
  });

  it("fails closed for malformed owner metadata", async () => {
    setDocSnap({
      exists: true,
      id: "proj-malformed",
      data: () =>
        makeProjectData({
          coOwnerIds: ["co-owner-1", 42],
          ownerPageVisible: ["co-owner-1", null],
          ownerPageHidden: ["legacy-owner", false],
        }),
    });

    const result = await getProject("builder-1", "proj-malformed");

    expect(result?.coOwnerIds).toEqual([]);
    expect(result?.ownerPageVisible).toEqual([]);
    expect(result?.ownerPageHidden).toEqual([]);
  });
});

// =====================================================================
// createProject
// =====================================================================
describe("createProject", () => {
  it("creates a basic project", async () => {
    const result = await createProject("builder-1", {
      title: "New Project",
    });

    expect(result).toMatchObject({
      builderId: "builder-1",
      title: "New Project",
      description: "",
      privacy: "private",
    });
    expect(result).not.toHaveProperty("applicationAssets");
    expect(mockDocRef.set).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "New Project",
        description: "",
        privacy: "private",
        projectUrl: null,
        githubRepoUrl: null,
        coverImageUrl: null,
        createdAt: "SERVER_TIMESTAMP",
        lastActiveAt: "SERVER_TIMESTAMP",
      }),
    );
    expect(mockDocRef.set.mock.calls[0]?.[0]).not.toHaveProperty(
      "applicationAssets",
    );
  });

  it("creates project with all optional fields", async () => {
    const result = await createProject("builder-1", {
      title: "Full Project",
      description: "A detailed description",
      privacy: "public",
      projectUrl: "https://myproject.com",
      githubRepoUrl: "https://github.com/me/project",
      openRoles: ["developer", "designer"],
    });

    expect(result).toMatchObject({
      title: "Full Project",
      description: "A detailed description",
      privacy: "public",
      projectUrl: "https://myproject.com",
      githubRepoUrl: "https://github.com/me/project",
    });
  });

  it("creates share token for link-only projects", async () => {
    const result = await createProject("builder-1", {
      title: "Link Project",
      privacy: "link",
    });

    expect(result.shareToken).toBe("test-share-token-21ch");
    expect(mockDocRef.set).toHaveBeenCalledWith(
      expect.objectContaining({
        privacy: "link",
        shareToken: "test-share-token-21ch",
      }),
    );
  });

  it("encrypts description for encrypted privacy", async () => {
    await createProject("builder-1", {
      title: "Secret Project",
      description: "my secret data",
      privacy: "encrypted",
    });

    expect(mockDocRef.set).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Secret Project",
        description: "encrypted:my secret data",
        privacy: "encrypted",
      }),
    );
  });

  it("sets order based on existing project count", async () => {
    // Mock count to return 3
    mockCountRef.get = async () => ({ data: () => ({ count: 3 }) });

    await createProject("builder-1", { title: "Fourth Project" });

    expect(mockDocRef.set).toHaveBeenCalledWith(
      expect.objectContaining({
        order: 3,
      }),
    );
  });

  it("honors an explicit nonnegative order", async () => {
    await createProject("builder-1", {
      title: "Pinned project",
      order: 7,
    });

    expect(mockDocRef.set).toHaveBeenCalledWith(
      expect.objectContaining({ order: 7 }),
    );
  });
});

// =====================================================================
// updateProject
// =====================================================================
describe("updateProject", () => {
  it("updates project with provided fields", async () => {
    await updateProject("builder-1", "proj-1", {
      title: "Updated Title",
      description: "Updated description",
    });

    expect(mockDocRef.update).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Updated Title",
        description: "Updated description",
        lastActiveAt: "SERVER_TIMESTAMP",
      }),
    );
  });

  it("generates share token when switching to link privacy", async () => {
    await updateProject("builder-1", "proj-1", {
      privacy: "link",
    });

    expect(mockDocRef.update).toHaveBeenCalledWith(
      expect.objectContaining({
        privacy: "link",
        shareToken: "test-share-token-21ch",
      }),
    );
  });

  it("preserves existing share token when updating link privacy with token", async () => {
    await updateProject("builder-1", "proj-1", {
      privacy: "link",
      shareToken: "existing-token",
    });

    expect(mockDocRef.update).toHaveBeenCalledWith(
      expect.objectContaining({
        privacy: "link",
        shareToken: "existing-token",
      }),
    );
  });

  it("preserves the stored share token on a repeated link-mode update", async () => {
    setDocSnap({
      exists: true,
      data: () => ({ privacy: "link", shareToken: "stored-token" }),
    });

    await updateProject("builder-1", "proj-1", { privacy: "link" });

    expect(mockDocRef.update).toHaveBeenCalledWith(
      expect.objectContaining({
        privacy: "link",
        shareToken: "stored-token",
      }),
    );
  });

  it("clears share token when switching to private", async () => {
    await updateProject("builder-1", "proj-1", {
      privacy: "private",
    });

    expect(mockDocRef.update).toHaveBeenCalledWith(
      expect.objectContaining({
        privacy: "private",
        shareToken: { _delete: true },
      }),
    );
  });

  it("clears share token when switching to encrypted", async () => {
    await updateProject("builder-1", "proj-1", {
      privacy: "encrypted",
    });

    expect(mockDocRef.update).toHaveBeenCalledWith(
      expect.objectContaining({
        privacy: "encrypted",
        shareToken: { _delete: true },
      }),
    );
  });

  it("clears share token when switching from link-only to public", async () => {
    await updateProject("builder-1", "proj-1", {
      privacy: "public",
    });

    expect(mockDocRef.update).toHaveBeenCalledWith(
      expect.objectContaining({
        privacy: "public",
        shareToken: { _delete: true },
      }),
    );
  });

  it("encrypts description when updating to encrypted with description", async () => {
    await updateProject("builder-1", "proj-1", {
      privacy: "encrypted",
      description: "sensitive data",
    });

    expect(mockDocRef.update).toHaveBeenCalledWith(
      expect.objectContaining({
        description: "encrypted:sensitive data",
      }),
    );
  });

  it("decrypts the stored description when leaving encrypted privacy", async () => {
    setDocSnap({
      exists: true,
      data: () => ({ privacy: "encrypted", description: "encrypted:secret" }),
    });

    await updateProject("builder-1", "proj-1", { privacy: "public" });

    expect(mockDocRef.update).toHaveBeenCalledWith(
      expect.objectContaining({
        privacy: "public",
        description: "secret",
      }),
    );
  });

  it("keeps an unreadable encrypted description unchanged during a privacy change", async () => {
    setDocSnap({
      exists: true,
      data: () => ({ privacy: "encrypted", description: "not-encrypted" }),
    });

    await updateProject("builder-1", "proj-1", { privacy: "public" });

    const update = mockDocRef.update.mock.calls[0]?.[0];
    expect(update).toMatchObject({ privacy: "public" });
    expect(update).not.toHaveProperty("description");
  });
});

// =====================================================================
// deleteProject
// =====================================================================
describe("deleteProject", () => {
  it("deletes the project", async () => {
    await deleteProject("builder-1", "proj-1");

    expect(mockDocRef.delete).toHaveBeenCalled();
  });
});

// =====================================================================
// resolveEditableProject (co-ownership edit authorization)
// =====================================================================
describe("resolveEditableProject", () => {
  it("resolves as storage owner when the editor owns the project", async () => {
    setDocSnap({
      exists: true,
      id: "mock-project-id",
      data: () => makeProjectData({ privacy: "public", title: "Mine" }),
    });

    const result = await resolveEditableProject("mock-project-id", "editor-1");

    expect(result).not.toBeNull();
    expect(result?.isStorageOwner).toBe(true);
    expect(result?.storageOwnerId).toBe("editor-1");
  });

  it("resolves as co-owner (not storage owner) via the coOwnerIds query", async () => {
    setDocSnap({ exists: false }); // not in the editor's own subcollection
    setSnap({
      docs: [
        {
          id: "project-1",
          ref: { parent: { parent: { id: "storage-1" } } },
          data: () => makeProjectData({ privacy: "public", title: "Shared" }),
        },
      ],
      empty: false,
    });

    const result = await resolveEditableProject("project-1", "co-1");

    expect(result).not.toBeNull();
    expect(result?.isStorageOwner).toBe(false);
    expect(result?.storageOwnerId).toBe("storage-1");
    // The coOwnerIds array-contains query must have been used.
    expect(whereSpy).toHaveBeenCalledWith(
      "coOwnerIds",
      "array-contains",
      "co-1",
    );
  });

  it("returns null when the editor is neither owner nor co-owner", async () => {
    setDocSnap({ exists: false });
    setSnap({ docs: [], empty: true });

    const result = await resolveEditableProject("project-1", "stranger");

    expect(result).toBeNull();
  });

  it("fails closed when a co-owned match has no storage-owner path", async () => {
    setDocSnap({ exists: false });
    setSnap({
      docs: [
        {
          id: "project-1",
          ref: { parent: {} },
          data: () => ({ privacy: "public", title: "Shared" }),
        },
      ],
      empty: false,
    });

    await expect(
      resolveEditableProject("project-1", "co-1"),
    ).resolves.toBeNull();
  });
});

// =====================================================================
// setOwnerProjectSettings (per-owner contribution + page presence)
// =====================================================================
describe("setOwnerProjectSettings", () => {
  it("writes the owner's contribution and hides via arrayUnion", async () => {
    await setOwnerProjectSettings("storage-1", "project-1", "owner-1", {
      contribution: "  Frontend + design  ",
      hidden: true,
    });

    expect(mockDocRef.update).toHaveBeenCalledWith({
      "ownerContributions.owner-1": "Frontend + design",
      ownerPageVisible: { _arrayRemove: ["owner-1"] },
      ownerPageHidden: { _arrayUnion: ["owner-1"] },
    });
  });

  it("un-hides via arrayRemove when hidden is false", async () => {
    await setOwnerProjectSettings("storage-1", "project-1", "owner-1", {
      hidden: false,
    });

    expect(mockDocRef.update).toHaveBeenCalledWith({
      ownerPageVisible: { _arrayUnion: ["owner-1"] },
      ownerPageHidden: { _arrayRemove: ["owner-1"] },
    });
  });

  it("does nothing when no settings are provided", async () => {
    await setOwnerProjectSettings("storage-1", "project-1", "owner-1", {});

    expect(mockDocRef.update).not.toHaveBeenCalled();
  });
});
