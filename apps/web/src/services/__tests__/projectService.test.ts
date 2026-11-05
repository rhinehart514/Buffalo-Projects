import { describe, it, expect, vi, beforeEach } from "vitest";
import { ZodError } from "zod";

import {
  ProjectLifecycleConflictError,
  ProjectWriteConflictError,
} from "@/projects/errors";

// ── Hoisted mocks ────────────────────────────────────────────────────
const {
  mockFieldValue,
  mockDocRef,
  mockBuilderGet,
  mockCountRef,
  collectionSpy,
  collectionGroupSpy,
  whereSpy,
  orderBySpy,
  setSnap,
  setSnapQueue,
  setDocSnap,
  runTransactionSpy,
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
  let _snapQueue: any[] = [];

  // Chainable query for subcollections
  const _subQ: Record<string, any> = {};

  const _whereSpy = vi.fn((..._args: any[]) => _subQ);
  const _orderBySpy = vi.fn((..._args: any[]) => _subQ);
  const _limitSpy = vi.fn((..._args: any[]) => _subQ);

  // Project doc ref (for .doc(projectId) on the projects subcollection)
  const _mockDocRef: Record<string, any> = {
    id: "mock-project-id",
    get: vi.fn(async () => _docSnap),
    create: vi.fn(async () => {}),
    set: vi.fn(async () => {}),
    update: vi.fn(async () => {}),
    delete: vi.fn(async () => {}),
  };
  const _mockBuilderGet = vi.fn(async () => ({
    exists: true,
    data: () => ({ status: "active" }),
  }));
  const _mockTransaction = {
    get: vi.fn(
      async <T>(ref: { get: () => Promise<T> }): Promise<T> => ref.get(),
    ),
    update: vi.fn(
      async (
        ref: { update: (data: Record<string, unknown>) => Promise<void> },
        data: Record<string, unknown>,
      ) => ref.update(data),
    ),
    set: vi.fn(
      async (
        ref: { set: (data: Record<string, unknown>) => Promise<void> },
        data: Record<string, unknown>,
      ) => ref.set(data),
    ),
    create: vi.fn(
      async (
        ref: { create: (data: Record<string, unknown>) => Promise<void> },
        data: Record<string, unknown>,
      ) => ref.create(data),
    ),
    delete: vi.fn(async (ref: { delete: () => Promise<void> }) => ref.delete()),
  };
  const _runTransactionSpy = vi.fn(
    async <T>(
      callback: (transaction: typeof _mockTransaction) => T | Promise<T>,
    ): Promise<T> => callback(_mockTransaction),
  );

  _subQ.where = _whereSpy;
  _subQ.orderBy = _orderBySpy;
  _subQ.limit = _limitSpy;
  _subQ.get = async () => _snapQueue.shift() ?? _snap;
  _subQ.doc = (id?: string) => {
    _mockDocRef.id = id ?? "mock-project-id";
    return _mockDocRef;
  };
  _subQ.count = () => _mockCountRef;

  // Builder doc ref (for .doc(builderId) which has .collection("projects"))
  const _mockBuilderDocRef: Record<string, any> = {
    id: "mock-builder-id",
    get: _mockBuilderGet,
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
    mockBuilderGet: _mockBuilderGet,
    mockCountRef: _mockCountRef,
    collectionSpy: _collectionSpy,
    collectionGroupSpy: _collectionGroupSpy,
    whereSpy: _whereSpy,
    orderBySpy: _orderBySpy,
    limitSpy: _limitSpy,
    setSnap: (s: any) => {
      _snap = s;
      _snapQueue = [];
    },
    setSnapQueue: (snapshots: any[]) => {
      _snapQueue = [...snapshots];
    },
    setDocSnap: (s: any) => {
      _docSnap = s;
    },
    runTransactionSpy: _runTransactionSpy,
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
    runTransaction: runTransactionSpy,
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
  resolveReadableProject,
} from "@/projects/repository";
import {
  setOwnerProjectSettings,
  createProject,
  ensureOnboardingDefaultProject,
  onboardingDefaultProjectId,
  updateProject as updatePersistedProject,
  deleteProject,
} from "@/projects/service";

function updateProject(
  storageOwnerId: string,
  projectId: string,
  data: Parameters<typeof updatePersistedProject>[3],
  options?: Parameters<typeof updatePersistedProject>[4],
) {
  return updatePersistedProject(
    storageOwnerId,
    projectId,
    storageOwnerId,
    data,
    options,
  );
}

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
  mockBuilderGet.mockResolvedValue({
    exists: true,
    data: () => ({ status: "active" }),
  });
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

  it("quarantines an encrypted Project when its ciphertext cannot be decrypted", async () => {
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

    const quarantine = vi.spyOn(console, "error").mockImplementation(() => {});
    const result = await getProjects("builder-1");

    expect(result).toEqual([]);
    expect(quarantine).toHaveBeenCalledWith(
      "[projects] quarantined malformed persisted Project",
      expect.objectContaining({ field: "description" }),
    );
    quarantine.mockRestore();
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
          templateType: "engineering",
          skillEvidence: [
            {
              skill: "Research",
              evidence: "Twelve interviews",
              source: "manual",
            },
          ],
          evidence: [
            {
              id: "evidence-1",
              type: "doc",
              source: "notes.md",
              createdAt: { toDate: () => new Date("2026-05-03") },
            },
          ],
          milestones: [
            {
              id: "milestone-1",
              title: "Tested the workflow",
              note: "Five people completed it",
              date: "2026-05-04",
            },
          ],
          pageConfig: {
            showMetrics: true,
            showActivity: true,
            showCanvas: false,
            featuredMilestoneIds: ["milestone-1"],
          },
          ownerContributions: { "builder-1": "Built the sync boundary." },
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
      templateType: "engineering",
      evidence: [
        expect.objectContaining({
          id: "evidence-1",
          createdAt: new Date("2026-05-03"),
        }),
      ],
      milestones: [
        expect.objectContaining({
          id: "milestone-1",
          note: "Five people completed it",
        }),
      ],
      pageConfig: expect.objectContaining({
        featuredMilestoneIds: ["milestone-1"],
      }),
      ownerContributions: { "builder-1": "Built the sync boundary." },
    });
  });

  it.each([
    ["skillEvidence", [{ skill: "", evidence: "missing skill" }]],
    ["pageConfig", { showMetrics: true }],
    ["ownerContributions", { "builder-1": 42 }],
    ["order", -1],
    ["projectUrl", "javascript:alert(1)"],
  ])("quarantines malformed canonical %s data", async (field, value) => {
    const quarantine = vi.spyOn(console, "error").mockImplementation(() => {});
    setDocSnap({
      exists: true,
      id: `proj-bad-${field}`,
      data: () => makeProjectData({ [field]: value }),
    });

    await expect(
      getProject("builder-1", `proj-bad-${field}`),
    ).resolves.toBeNull();
    expect(quarantine).toHaveBeenCalled();
    quarantine.mockRestore();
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
    const quarantine = vi.spyOn(console, "error").mockImplementation(() => {});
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

    expect(result).toBeNull();
    expect(quarantine).toHaveBeenCalledWith(
      "[projects] quarantined malformed persisted Project",
      { projectId: "proj-malformed", field: "coOwnerIds.1" },
    );
    quarantine.mockRestore();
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

  it.each([
    ["projectUrl", "javascript:alert(1)"],
    ["githubRepoUrl", "not a repository URL"],
    ["coverImageUrl", "data:image/png;base64,secret"],
  ])("rejects malformed %s before writing", async (field, value) => {
    await expect(
      createProject("builder-1", {
        title: "Invalid Project",
        [field]: value,
      }),
    ).rejects.toBeInstanceOf(ZodError);
    expect(mockDocRef.set).not.toHaveBeenCalled();
  });

  it("accepts http URLs and keeps omitted URL fields as explicit storage clears", async () => {
    await createProject("builder-1", {
      title: "Valid URLs",
      projectUrl: "http://localhost:3000/demo",
      coverImageUrl: "https://example.com/cover.png",
    });

    expect(mockDocRef.set).toHaveBeenCalledWith(
      expect.objectContaining({
        projectUrl: "http://localhost:3000/demo",
        githubRepoUrl: null,
        coverImageUrl: "https://example.com/cover.png",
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

  it("refuses a new Project once the Builder holds 200", async () => {
    const original = mockCountRef.get;
    mockCountRef.get = async () => ({ data: () => ({ count: 200 }) });
    try {
      await expect(
        createProject("builder-1", { title: "Two hundred and first" }),
      ).rejects.toMatchObject({ name: "BuilderCapError", cap: 200 });
      expect(mockDocRef.set).not.toHaveBeenCalled();
    } finally {
      mockCountRef.get = original;
    }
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

  it("creates the onboarding Project at one reserved path and reuses it", async () => {
    const reservedId = onboardingDefaultProjectId("builder-1");
    const created = await ensureOnboardingDefaultProject("builder-1", {
      title: "Onboarding Project",
    });

    expect(created.id).toBe(reservedId);
    expect(mockDocRef.create).toHaveBeenCalledTimes(1);
    expect(mockDocRef.create).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Onboarding Project" }),
    );

    setDocSnap({
      exists: true,
      id: reservedId,
      data: () => makeProjectData({ title: "Onboarding Project" }),
    });
    const reused = await ensureOnboardingDefaultProject("builder-1", {
      title: "A retry must not overwrite this",
    });

    expect(reused).toMatchObject({
      id: reservedId,
      title: "Onboarding Project",
    });
    expect(mockDocRef.create).toHaveBeenCalledTimes(1);
  });

  it("returns the winning onboarding Project after a concurrent create", async () => {
    const reservedId = onboardingDefaultProjectId("builder-1");
    mockDocRef.get
      .mockResolvedValueOnce({ exists: false, data: () => ({}) })
      .mockResolvedValueOnce({
        exists: true,
        id: reservedId,
        data: () => makeProjectData({ title: "Winning Project" }),
      });
    runTransactionSpy.mockRejectedValueOnce(
      Object.assign(new Error("already exists"), { code: 6 }),
    );

    await expect(
      ensureOnboardingDefaultProject("builder-1", {
        title: "Losing Project",
      }),
    ).resolves.toMatchObject({
      id: reservedId,
      title: "Winning Project",
    });
  });

  it("reserves globally distinct onboarding Project ids for different Builders", () => {
    const first = onboardingDefaultProjectId("builder-1");
    const second = onboardingDefaultProjectId("builder-2");

    expect(first).not.toBe(second);
    expect(first).toMatch(/^onboarding_[a-f0-9]{32}$/);
    expect(second).toMatch(/^onboarding_[a-f0-9]{32}$/);
  });

  it("rejects Project creation after account deletion enters its barrier", async () => {
    mockBuilderGet.mockResolvedValueOnce({
      exists: true,
      data: () => ({ status: "deleting" }),
    });

    await expect(
      createProject("builder-1", { title: "Too late" }),
    ).rejects.toThrow("Builder is not available for Project writes");
    expect(mockDocRef.set).not.toHaveBeenCalled();
  });
});

// =====================================================================
// updateProject
// =====================================================================
describe("updateProject", () => {
  beforeEach(() => {
    setDocSnap({
      exists: true,
      data: () => ({
        privacy: "private",
        description: "Stored description",
      }),
    });
  });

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

  it("rechecks co-owner authority in the content-update transaction", async () => {
    setDocSnap({
      exists: true,
      data: () => ({
        privacy: "private",
        description: "Stored description",
        coOwnerIds: ["co-owner"],
      }),
    });

    await updatePersistedProject("storage-owner", "proj-1", "co-owner", {
      title: "Still authorized",
    });
    expect(mockDocRef.update).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Still authorized" }),
    );

    vi.clearAllMocks();
    setDocSnap({
      exists: true,
      data: () => ({
        privacy: "private",
        description: "Stored description",
        coOwnerIds: [],
      }),
    });
    await expect(
      updatePersistedProject("storage-owner", "proj-1", "co-owner", {
        title: "Revoked write",
      }),
    ).rejects.toThrow("caller lacks edit authority");
    expect(mockDocRef.update).not.toHaveBeenCalled();
  });

  it("rejects an update when the acting Builder starts deleting", async () => {
    mockBuilderGet
      .mockResolvedValueOnce({
        exists: true,
        data: () => ({ status: "active" }),
      })
      .mockResolvedValueOnce({
        exists: true,
        data: () => ({ status: "deleting" }),
      });

    await expect(
      updatePersistedProject("storage-owner", "proj-1", "co-owner", {
        title: "Too late",
      }),
    ).rejects.toBeInstanceOf(ProjectLifecycleConflictError);
    expect(mockDocRef.update).not.toHaveBeenCalled();
  });

  it("rejects a conditional update when the Project changed after the adapter read", async () => {
    const expectedProject = {
      id: "proj-1",
      builderId: "builder-1",
      ...makeProjectData({ title: "Expected title" }),
      createdAt: new Date("2024-01-01"),
      lastActiveAt: new Date("2024-01-02"),
    };
    setDocSnap({
      id: "proj-1",
      exists: true,
      data: () => makeProjectData({ title: "Concurrent title" }),
    });

    await expect(
      updatePersistedProject(
        "builder-1",
        "proj-1",
        "builder-1",
        { title: "Replacement title" },
        { expectedProject },
      ),
    ).rejects.toBeInstanceOf(ProjectWriteConflictError);
    expect(mockDocRef.update).not.toHaveBeenCalled();
  });

  it("deletes only explicitly clearable replacement fields", async () => {
    await updateProject(
      "builder-1",
      "proj-1",
      { title: "Still here" },
      { deleteFields: ["currentAsk", "projectUrl"] },
    );

    expect(mockDocRef.update).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Still here",
        currentAsk: { _delete: true },
        projectUrl: { _delete: true },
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

  it.each([
    ["shareToken", "attacker-token"],
    ["coOwnerIds", ["attacker"]],
    ["collaborators", []],
    ["ownerPageVisible", ["attacker"]],
    ["lastActiveAt", new Date()],
  ])(
    "rejects aggregate-owned update field %s before writing",
    async (field, value) => {
      await expect(
        updateProject("builder-1", "proj-1", {
          title: "Plausible content",
          [field]: value,
        } as never),
      ).rejects.toBeInstanceOf(ZodError);
      expect(mockDocRef.update).not.toHaveBeenCalled();
    },
  );

  it("rejects malformed or unbounded nested Project content before writing", async () => {
    await expect(
      updateProject("builder-1", "proj-1", {
        evidence: Array.from({ length: 101 }, (_, index) => ({
          id: `evidence-${index}`,
          type: "file" as const,
          source: `proof-${index}.txt`,
        })),
      }),
    ).rejects.toBeInstanceOf(ZodError);
    expect(mockDocRef.update).not.toHaveBeenCalled();
  });

  it("preserves the stored share token on a repeated link-mode update", async () => {
    setDocSnap({
      exists: true,
      data: () => ({
        privacy: "link",
        description: "Stored description",
        shareToken: "stored-token",
      }),
    });

    await updateProject("builder-1", "proj-1", { privacy: "link" });

    expect(mockDocRef.update).toHaveBeenCalledWith(
      expect.objectContaining({
        privacy: "link",
        shareToken: "stored-token",
      }),
    );
  });

  it.each([undefined, null])(
    "normalizes a legacy %s stored description while changing privacy",
    async (description) => {
      setDocSnap({
        exists: true,
        data: () => ({ privacy: "private", description }),
      });

      await updateProject("builder-1", "proj-1", { privacy: "encrypted" });

      expect(mockDocRef.update).toHaveBeenCalledWith(
        expect.objectContaining({ privacy: "encrypted", description: "" }),
      );
    },
  );

  it.each([undefined, null])(
    "uses canonical private privacy for a legacy %s stored value",
    async (privacy) => {
      setDocSnap({
        exists: true,
        data: () => ({ privacy, description: "legacy text" }),
      });

      await updateProject("builder-1", "proj-1", {
        description: "replacement text",
      });

      expect(mockDocRef.update).toHaveBeenCalledWith(
        expect.objectContaining({ description: "replacement text" }),
      );
    },
  );

  it("rejects a truly malformed stored description", async () => {
    setDocSnap({
      exists: true,
      data: () => ({ privacy: "private", description: { text: "nope" } }),
    });

    await expect(
      updateProject("builder-1", "proj-1", { title: "Still invalid" }),
    ).rejects.toThrow("invalid stored description");
    expect(mockDocRef.update).not.toHaveBeenCalled();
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

  it("encrypts a description-only update when stored privacy is encrypted", async () => {
    setDocSnap({
      exists: true,
      data: () => ({
        privacy: "encrypted",
        description: "encrypted:old secret",
      }),
    });

    await updateProject("builder-1", "proj-1", {
      description: "replacement secret",
    });

    expect(mockDocRef.update).toHaveBeenCalledWith(
      expect.objectContaining({
        description: "encrypted:replacement secret",
      }),
    );
  });

  it("encrypts the stored plaintext when entering encrypted privacy without a replacement", async () => {
    setDocSnap({
      exists: true,
      data: () => ({ privacy: "private", description: "existing text" }),
    });

    await updateProject("builder-1", "proj-1", { privacy: "encrypted" });

    expect(mockDocRef.update).toHaveBeenCalledWith(
      expect.objectContaining({
        privacy: "encrypted",
        description: "encrypted:existing text",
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

  it("aborts a privacy change when the stored encrypted description is unreadable", async () => {
    setDocSnap({
      exists: true,
      data: () => ({ privacy: "encrypted", description: "not-encrypted" }),
    });

    await expect(
      updateProject("builder-1", "proj-1", { privacy: "public" }),
    ).rejects.toThrow("Cannot decrypt");
    expect(mockDocRef.update).not.toHaveBeenCalled();
  });

  it.each([
    ["encrypted", "public"],
    ["private", "encrypted"],
  ] as const)(
    "honors an explicit empty description when changing %s privacy to %s",
    async (currentPrivacy, nextPrivacy) => {
      setDocSnap({
        exists: true,
        data: () => ({
          privacy: currentPrivacy,
          description:
            currentPrivacy === "encrypted"
              ? "encrypted:do not restore"
              : "do not restore",
        }),
      });

      await updateProject("builder-1", "proj-1", {
        privacy: nextPrivacy,
        description: "",
      });

      expect(mockDocRef.update).toHaveBeenCalledWith(
        expect.objectContaining({ privacy: nextPrivacy, description: "" }),
      );
    },
  );

  it("clears an encrypted description without writing ciphertext", async () => {
    setDocSnap({
      exists: true,
      data: () => ({
        privacy: "encrypted",
        description: "encrypted:old secret",
      }),
    });

    await updateProject("builder-1", "proj-1", { description: "" });

    expect(mockDocRef.update).toHaveBeenCalledWith(
      expect.objectContaining({ description: "" }),
    );
  });
});

// =====================================================================
// deleteProject
// =====================================================================
describe("deleteProject", () => {
  it("deletes the project", async () => {
    setDocSnap({
      exists: true,
      data: () => ({ coOwnerIds: [] }),
    });
    await deleteProject("builder-1", "proj-1", "builder-1");

    expect(mockDocRef.delete).toHaveBeenCalled();
  });

  it("refuses to destroy a Project while it still has co-owners", async () => {
    setDocSnap({
      exists: true,
      data: () => ({ coOwnerIds: ["co-owner"] }),
    });

    await expect(
      deleteProject("builder-1", "proj-1", "builder-1"),
    ).rejects.toThrow("Remove all co-owners");
    expect(mockDocRef.delete).not.toHaveBeenCalled();
  });

  it("rechecks storage-owner authority instead of trusting route resolution", async () => {
    setDocSnap({
      exists: true,
      data: () => ({ coOwnerIds: [] }),
    });

    await expect(
      deleteProject("builder-1", "proj-1", "revoked-co-owner"),
    ).rejects.toThrow("caller lacks edit authority");
    expect(mockDocRef.delete).not.toHaveBeenCalled();
  });

  it("rejects deletion after the Builder lifecycle barrier commits", async () => {
    mockBuilderGet.mockResolvedValueOnce({
      exists: true,
      data: () => ({ status: "deleting" }),
    });
    setDocSnap({
      exists: true,
      data: () => ({ coOwnerIds: [] }),
    });

    await expect(
      deleteProject("builder-1", "proj-1", "builder-1"),
    ).rejects.toBeInstanceOf(ProjectLifecycleConflictError);
    expect(mockDocRef.delete).not.toHaveBeenCalled();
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
// resolveReadableProject (credential-safe collaborator authorization)
// =====================================================================
describe("resolveReadableProject", () => {
  it("resolves a collaborator through the server-side membership index", async () => {
    setDocSnap({ exists: false });
    setSnapQueue([
      { docs: [], empty: true },
      {
        docs: [
          {
            id: "project-1",
            ref: { parent: { parent: { id: "storage-1" } } },
            data: () =>
              makeProjectData({
                privacy: "link",
                shareToken: "server-only-token",
                collaboratorIds: ["collaborator-1"],
              }),
          },
        ],
        empty: false,
      },
    ]);

    const result = await resolveReadableProject("project-1", "collaborator-1");

    expect(result).toMatchObject({
      storageOwnerId: "storage-1",
      isStorageOwner: false,
      access: "collaborator",
      project: { id: "project-1", privacy: "link" },
    });
    expect(whereSpy).toHaveBeenCalledWith(
      "collaboratorIds",
      "array-contains",
      "collaborator-1",
    );
  });

  it("returns null when the caller has no Project membership", async () => {
    setDocSnap({ exists: false });
    setSnapQueue([
      { docs: [], empty: true },
      { docs: [], empty: true },
    ]);

    await expect(
      resolveReadableProject("project-1", "stranger"),
    ).resolves.toBeNull();
  });
});

// =====================================================================
// setOwnerProjectSettings (per-owner contribution + page presence)
// =====================================================================
describe("setOwnerProjectSettings", () => {
  beforeEach(() => {
    setDocSnap({
      exists: true,
      data: () => ({ coOwnerIds: ["owner-1"] }),
    });
  });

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

  it("rejects owner-setting writes after either Builder starts deleting", async () => {
    mockBuilderGet
      .mockResolvedValueOnce({
        exists: true,
        data: () => ({ status: "active" }),
      })
      .mockResolvedValueOnce({
        exists: true,
        data: () => ({ status: "deleting" }),
      });

    await expect(
      setOwnerProjectSettings("storage-1", "project-1", "owner-1", {
        hidden: true,
      }),
    ).rejects.toBeInstanceOf(ProjectLifecycleConflictError);
    expect(mockDocRef.update).not.toHaveBeenCalled();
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

  it("does not recreate settings after co-owner authority is revoked", async () => {
    setDocSnap({
      exists: true,
      data: () => ({ coOwnerIds: [] }),
    });

    await expect(
      setOwnerProjectSettings("storage-1", "project-1", "owner-1", {
        contribution: "Stale authority",
      }),
    ).rejects.toThrow("caller lacks edit authority");
    expect(mockDocRef.update).not.toHaveBeenCalled();
  });
});
