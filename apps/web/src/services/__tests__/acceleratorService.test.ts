import { describe, it, expect, vi, beforeEach } from "vitest";

// ── Hoisted mocks ────────────────────────────────────────────────────
// vi.mock factories are hoisted above imports, so they can only reference
// values returned by vi.hoisted().
const {
  mockFieldValue,
  mockDocRef,
  collectionSpy,
  whereSpy,
  orderBySpy,
  limitSpy,
  _getSpy,
  _addSpy,
  _docSpy,
  setSnap,
} = vi.hoisted(() => {
  const _mockFieldValue = {
    serverTimestamp: () => "SERVER_TIMESTAMP",
    arrayUnion: (...args: unknown[]) => ({ _arrayUnion: args }),
  };

  const _mockDocRef: Record<string, any> = {
    get: async () => ({ exists: false }),
    set: async () => {},
    update: async () => {},
    delete: async () => {},
  };

  // Shared mutable snap that get() returns — tests set this via setSnap
  let _snap: any = { docs: [], empty: true };

  // Chainable query — every method returns the same object
  const _q: Record<string, any> = {};

  const _whereSpy = (...args: any[]) => {
    _whereSpy._calls.push(args);
    return _q;
  };
  _whereSpy._calls = [] as any[][];
  _whereSpy.mockClear = () => {
    _whereSpy._calls = [];
  };

  const _orderBySpy = (...args: any[]) => {
    _orderBySpy._calls.push(args);
    return _q;
  };
  _orderBySpy._calls = [] as any[][];
  _orderBySpy.mockClear = () => {
    _orderBySpy._calls = [];
  };

  const _limitSpy = (...args: any[]) => {
    _limitSpy._calls.push(args);
    return _q;
  };
  _limitSpy._calls = [] as any[][];
  _limitSpy.mockClear = () => {
    _limitSpy._calls = [];
  };

  const _getSpy = async () => _snap;
  const _addSpy = async (data: any) => ({ id: "new-doc-id", ...data });
  const _docSpy = (..._args: any[]) => _mockDocRef;

  _q.where = _whereSpy;
  _q.orderBy = _orderBySpy;
  _q.limit = _limitSpy;
  _q.get = _getSpy;
  _q.add = _addSpy;
  _q.doc = _docSpy;
  _mockDocRef.collection = (..._args: any[]) => _q;

  const _collectionSpy = (..._args: any[]) => {
    _collectionSpy._calls.push(_args);
    return _q;
  };
  _collectionSpy._calls = [] as any[][];
  _collectionSpy.mockClear = () => {
    _collectionSpy._calls = [];
  };

  const _mockAdminDb = { collection: _collectionSpy };

  return {
    mockFieldValue: _mockFieldValue,
    mockDocRef: _mockDocRef,
    mockAdminDb: _mockAdminDb,
    collectionSpy: _collectionSpy,
    whereSpy: _whereSpy,
    orderBySpy: _orderBySpy,
    limitSpy: _limitSpy,
    _getSpy: _getSpy,
    _addSpy: _addSpy,
    _docSpy: _docSpy,
    setSnap: (s: any) => {
      _snap = s;
    },
  };
});

vi.mock("firebase-admin/firestore", () => ({
  FieldValue: mockFieldValue,
}));

vi.mock("@/services/firebaseAdmin", () => ({
  adminDb: { collection: collectionSpy },
}));

// ── Import under test ────────────────────────────────────────────────
import {
  getBuilder,
  getBuilderByHandle,
  getProjectById,
  createBuilder,
  updateBuilder,
  listBuilders,
  listPublicBuilders,
  getMilestones,
  listOpportunities,
  createOpportunity,
  getMatchedOpportunities,
  listApplications,
  updateApplicationStatus,
} from "../acceleratorService";

// ── Helpers ──────────────────────────────────────────────────────────
function makeDocSnap(id: string, data: Record<string, any>) {
  return { id, data: () => data };
}

function makeExistingDocSnap(id: string, data: Record<string, any>) {
  return { id, exists: true, data: () => data };
}

function wasCalledWith(spy: { _calls: any[][] }, ...expected: any[]) {
  return spy._calls.some((call) =>
    expected.every((arg, i) => {
      if (typeof arg === "object") {
        return JSON.stringify(call[i]) === JSON.stringify(arg);
      }
      return call[i] === arg;
    }),
  );
}

beforeEach(() => {
  setSnap({ docs: [], empty: true });
  collectionSpy.mockClear();
  whereSpy.mockClear();
  orderBySpy.mockClear();
  limitSpy.mockClear();
  mockDocRef.get = vi.fn(async () => ({ exists: false }));
  mockDocRef.set = vi.fn(async () => {});
  mockDocRef.update = vi.fn(async () => {});
  mockDocRef.delete = vi.fn(async () => {});
});

// =====================================================================
// getBuilder
// =====================================================================
describe("getBuilder", () => {
  it("returns builder when document exists", async () => {
    mockDocRef.get = vi.fn(async () => ({
      exists: true,
      id: "uid-1",
      data: () => ({ name: "Alice", track: "builder" }),
    }));

    const result = await getBuilder("uid-1");
    expect(result).toEqual({
      uid: "uid-1",
      name: "Alice",
      track: "builder",
      hasApiKey: false,
    });
    expect(wasCalledWith(collectionSpy, "builders")).toBe(true);
  });

  it("returns null when document does not exist", async () => {
    mockDocRef.get = vi.fn(async () => ({ exists: false }));
    const result = await getBuilder("uid-missing");
    expect(result).toBeNull();
  });
});

// =====================================================================
// getBuilderByHandle
// =====================================================================
describe("getBuilderByHandle", () => {
  it("returns builder when handle matches a public profile", async () => {
    setSnap({
      empty: false,
      docs: [
        makeDocSnap("uid-2", { name: "Bob", handle: "bob", privacy: "public" }),
      ],
    });

    const result = await getBuilderByHandle("bob");
    expect(result).toEqual({
      uid: "uid-2",
      name: "Bob",
      handle: "bob",
      privacy: "public",
      hasApiKey: false,
    });
    expect(wasCalledWith(whereSpy, "handle", "==", "bob")).toBe(true);
  });

  it("returns builder for legacy profilePublic:true profiles", async () => {
    setSnap({
      empty: false,
      docs: [
        makeDocSnap("uid-2b", {
          name: "Bob2",
          handle: "bob2",
          profilePublic: true,
        }),
      ],
    });

    const result = await getBuilderByHandle("bob2");
    expect(result).toEqual({
      uid: "uid-2b",
      name: "Bob2",
      handle: "bob2",
      profilePublic: true,
      hasApiKey: false,
    });
  });

  it("returns link-only profiles when the profile share token matches", async () => {
    setSnap({
      empty: false,
      docs: [
        makeDocSnap("uid-link", {
          name: "Link Builder",
          handle: "link-builder",
          privacy: "link",
          shareToken: "profile-token",
        }),
      ],
    });

    const result = await getBuilderByHandle("link-builder", {
      shareToken: "profile-token",
    });

    expect(result).toEqual({
      uid: "uid-link",
      name: "Link Builder",
      handle: "link-builder",
      privacy: "link",
      shareToken: "profile-token",
      hasApiKey: false,
    });
  });

  it("does not unlock a link-only profile with a missing or wrong token", async () => {
    setSnap({
      empty: false,
      docs: [
        makeDocSnap("uid-link", {
          name: "Link Builder",
          handle: "link-builder",
          privacy: "link",
          shareToken: "profile-token",
        }),
      ],
    });

    await expect(getBuilderByHandle("link-builder")).resolves.toBeNull();

    setSnap({
      empty: false,
      docs: [
        makeDocSnap("uid-link", {
          name: "Link Builder",
          handle: "link-builder",
          privacy: "link",
          shareToken: "profile-token",
        }),
      ],
    });

    await expect(
      getBuilderByHandle("link-builder", { shareToken: "project-token" }),
    ).resolves.toBeNull();
  });

  it("returns null when profile is private", async () => {
    setSnap({
      empty: false,
      docs: [
        makeDocSnap("uid-priv", {
          name: "Private",
          handle: "priv",
          privacy: "private",
        }),
      ],
    });

    const result = await getBuilderByHandle("priv");
    expect(result).toBeNull();
  });

  it("allows owner-scoped callers to include private profiles explicitly", async () => {
    setSnap({
      empty: false,
      docs: [
        makeDocSnap("uid-priv", {
          name: "Private",
          handle: "priv",
          privacy: "private",
        }),
      ],
    });

    const result = await getBuilderByHandle("priv", { includePrivate: true });

    expect(result).toEqual({
      uid: "uid-priv",
      name: "Private",
      handle: "priv",
      privacy: "private",
      hasApiKey: false,
    });
  });

  it("returns null when no matching handle found", async () => {
    setSnap({ empty: true, docs: [] });
    const result = await getBuilderByHandle("nonexistent");
    expect(result).toBeNull();
  });
});

// =====================================================================
// getProjectById
// =====================================================================
describe("getProjectById", () => {
  it("returns a project by document id", async () => {
    mockDocRef.get = vi.fn(async () =>
      makeExistingDocSnap("project-1", {
        title: "Proof Profile",
        description: "A project-backed proof profile.",
        privacy: "public",
        createdAt: { toDate: () => new Date("2026-05-01") },
        lastActiveAt: { toDate: () => new Date("2026-05-02") },
      }),
    );

    const result = await getProjectById("builder-1", "project-1");

    expect(result).toMatchObject({
      id: "project-1",
      builderId: "builder-1",
      title: "Proof Profile",
      privacy: "public",
    });
  });

  it("falls back to slug lookup for public proof URLs", async () => {
    mockDocRef.get = vi.fn(async () => ({ exists: false }));
    setSnap({
      empty: false,
      docs: [
        makeExistingDocSnap("project-1", {
          slug: "proof-profile",
          title: "Proof Profile",
          description: "A project-backed proof profile.",
          privacy: "public",
          createdAt: { toDate: () => new Date("2026-05-01") },
          lastActiveAt: { toDate: () => new Date("2026-05-02") },
        }),
      ],
    });

    const result = await getProjectById("builder-1", "proof-profile");

    expect(result).toMatchObject({
      id: "project-1",
      builderId: "builder-1",
      slug: "proof-profile",
      title: "Proof Profile",
    });
    expect(wasCalledWith(whereSpy, "slug", "==", "proof-profile")).toBe(true);
    expect(wasCalledWith(limitSpy, 1)).toBe(true);
  });
});

// =====================================================================
// createBuilder
// =====================================================================
describe("createBuilder", () => {
  it("generates a handle from the name", async () => {
    const result = await createBuilder({
      uid: "uid-3",
      name: "Jane Doe",
      email: "jane@example.com",
      track: "builder",
    });
    expect(result.handle).toBe("jane-doe");
    expect(result.uid).toBe("uid-3");
  });

  it("strips leading/trailing hyphens from handle", async () => {
    const result = await createBuilder({
      uid: "uid-4",
      name: "---Test---",
      email: "t@example.com",
      track: "operator",
    });
    expect(result.handle).toBe("test");
  });

  it("defaults to solo mode when no podId", async () => {
    const result = await createBuilder({
      uid: "uid-5",
      name: "Solo Sam",
      email: "sam@example.com",
      track: "builder",
    });
    expect(result.mode).toBe("solo");
    expect(result).not.toHaveProperty("podId");
  });

  it("defaults to cohort mode when podId is provided", async () => {
    const result = await createBuilder({
      uid: "uid-6",
      name: "Cohort Chris",
      email: "chris@example.com",
      track: "builder",
      podId: "pod-1",
    });
    expect(result.mode).toBe("cohort");
    expect(result.podId).toBe("pod-1");
    expect(result.cohort).toBe("spring-2026");
  });

  it("respects explicit mode override", async () => {
    const result = await createBuilder({
      uid: "uid-7",
      name: "Alumni Alex",
      email: "alex@example.com",
      track: "operator",
      mode: "alumni",
    });
    expect(result.mode).toBe("alumni");
  });

  it("sets default values for tags, role, privacy", async () => {
    const result = await createBuilder({
      uid: "uid-8",
      name: "Default Dave",
      email: "dave@example.com",
      track: "builder",
    });
    expect(result.tags).toEqual([]);
    expect(result.privacy).toBe("public");
    expect(result.role).toBe("builder");
  });

  it("passes provided tags and seekingTypes through", async () => {
    const result = await createBuilder({
      uid: "uid-9",
      name: "Tag Tina",
      email: "tina@example.com",
      track: "builder",
      tags: ["react", "ai"],
      seekingTypes: ["mentorship"],
    });
    expect(result.tags).toEqual(["react", "ai"]);
    expect(result.seekingTypes).toEqual(["mentorship"]);
  });

  it("calls adminDb.set with FieldValue.serverTimestamp", async () => {
    await createBuilder({
      uid: "uid-10",
      name: "Timestamp Tom",
      email: "tom@example.com",
      track: "builder",
    });
    expect(mockDocRef.set).toHaveBeenCalledWith(
      expect.objectContaining({
        createdAt: "SERVER_TIMESTAMP",
        lastActiveAt: "SERVER_TIMESTAMP",
      }),
    );
  });
});

// =====================================================================
// updateBuilder
// =====================================================================
describe("updateBuilder", () => {
  it("calls update with data and serverTimestamp for lastActiveAt", async () => {
    await updateBuilder("uid-1", { name: "Updated" });
    expect(mockDocRef.update).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Updated",
        lastActiveAt: "SERVER_TIMESTAMP",
      }),
    );
  });
});

// =====================================================================
// listBuilders
// =====================================================================
describe("listBuilders", () => {
  it("lists all builders when no cohort filter", async () => {
    setSnap({
      docs: [makeDocSnap("a", { name: "A" }), makeDocSnap("b", { name: "B" })],
    });
    const result = await listBuilders();
    expect(result).toHaveLength(2);
    expect(result[0]).toEqual({ uid: "a", name: "A", hasApiKey: false });
  });

  it("filters by cohort when provided", async () => {
    setSnap({ docs: [makeDocSnap("c", { name: "C" })] });
    const result = await listBuilders("spring-2026");
    expect(result).toHaveLength(1);
    expect(wasCalledWith(whereSpy, "cohort", "==", "spring-2026")).toBe(true);
  });
});

// =====================================================================
// listPublicBuilders
// =====================================================================
describe("listPublicBuilders", () => {
  it("queries for public profiles and deduplicates results", async () => {
    setSnap({
      docs: [makeDocSnap("p1", { name: "Public", lastActiveAt: new Date() })],
    });
    const result = await listPublicBuilders();
    // Now queries both privacy:"public" and profilePublic:true
    expect(wasCalledWith(whereSpy, "privacy", "==", "public")).toBe(true);
    expect(wasCalledWith(whereSpy, "profilePublic", "==", true)).toBe(true);
    expect(wasCalledWith(orderBySpy, "lastActiveAt", "desc")).toBe(true);
    expect(wasCalledWith(limitSpy, 100)).toBe(true);
    // Same doc returned from both queries, should be deduplicated
    expect(result).toHaveLength(1);
  });
});

// =====================================================================
// getMilestones
// =====================================================================
describe("getMilestones", () => {
  it("returns milestones for a builder, ordered by week", async () => {
    setSnap({
      docs: [
        makeDocSnap("m1", { builderId: "b1", week: 1, shipped: "MVP" }),
        makeDocSnap("m2", { builderId: "b1", week: 2, shipped: "Feature" }),
      ],
    });
    const result = await getMilestones("b1");
    expect(result).toHaveLength(2);
    expect(wasCalledWith(collectionSpy, "submissions")).toBe(true);
    expect(wasCalledWith(whereSpy, "builderId", "==", "b1")).toBe(true);
    expect(wasCalledWith(orderBySpy, "week", "asc")).toBe(true);
  });

  it("returns empty array when no milestones exist", async () => {
    setSnap({ docs: [] });
    const result = await getMilestones("b-none");
    expect(result).toEqual([]);
  });
});

// =====================================================================
// listOpportunities
// =====================================================================
describe("listOpportunities", () => {
  it("filters by active flag when provided", async () => {
    setSnap({
      docs: [
        makeDocSnap("o1", {
          title: "Opp1",
          active: true,
          createdAt: new Date(),
        }),
      ],
    });
    const result = await listOpportunities(true);
    expect(result).toHaveLength(1);
    expect(wasCalledWith(whereSpy, "active", "==", true)).toBe(true);
  });

  it("orders by createdAt desc when no active filter", async () => {
    setSnap({ docs: [makeDocSnap("o2", { title: "Opp2" })] });
    await listOpportunities();
    expect(wasCalledWith(orderBySpy, "createdAt", "desc")).toBe(true);
  });

  it("sorts results by createdAt descending when active filter is set", async () => {
    const older = new Date("2026-01-01");
    const newer = new Date("2026-03-01");
    setSnap({
      docs: [
        makeDocSnap("o-old", { title: "Old", createdAt: older, active: true }),
        makeDocSnap("o-new", { title: "New", createdAt: newer, active: true }),
      ],
    });
    const result = await listOpportunities(true);
    expect(result[0]!.title).toBe("New");
    expect(result[1]!.title).toBe("Old");
  });
});

// =====================================================================
// createOpportunity
// =====================================================================
describe("createOpportunity", () => {
  it("creates opportunity and returns it with generated id", async () => {
    const data = {
      title: "Test Opp",
      description: "Desc",
      organization: "Org",
      type: "job" as const,
      tags: ["react"],
      link: "https://example.com",
      addedBy: "admin-1",
      active: true,
    };
    const result = await createOpportunity(data);
    expect(result.id).toBe("new-doc-id");
    expect(result.title).toBe("Test Opp");
    expect(result.createdAt).toBeInstanceOf(Date);
    expect(wasCalledWith(collectionSpy, "opportunities")).toBe(true);
  });
});

// =====================================================================
// getMatchedOpportunities
// =====================================================================
describe("getMatchedOpportunities", () => {
  it("falls back to listOpportunities(true) when tags are empty", async () => {
    setSnap({
      docs: [
        makeDocSnap("o-all", {
          title: "All",
          active: true,
          createdAt: new Date(),
        }),
      ],
    });
    const result = await getMatchedOpportunities([]);
    expect(result).toHaveLength(1);
    expect(wasCalledWith(whereSpy, "active", "==", true)).toBe(true);
  });

  it("fetches all active opportunities and scores by tag relevance", async () => {
    setSnap({
      docs: [
        makeDocSnap("o-match", {
          title: "Match",
          tags: ["react"],
          active: true,
          createdAt: new Date(),
        }),
        makeDocSnap("o-nomatch", {
          title: "No Match",
          tags: ["python"],
          active: true,
          createdAt: new Date(),
        }),
      ],
    });
    const result = await getMatchedOpportunities(["react", "nextjs"]);
    expect(wasCalledWith(whereSpy, "active", "==", true)).toBe(true);
    // No array-contains-any — we fetch all and score client-side
    expect(
      whereSpy._calls.some((c: any[]) => c[1] === "array-contains-any"),
    ).toBe(false);
    // Both opps returned, matched one first
    expect(result).toHaveLength(2);
    expect(result[0]!.title).toBe("Match");
  });

  it("scores higher for more tag matches", async () => {
    const now = new Date();
    setSnap({
      docs: [
        makeDocSnap("o-1tag", {
          title: "One Tag",
          tags: ["react"],
          active: true,
          createdAt: now,
        }),
        makeDocSnap("o-2tags", {
          title: "Two Tags",
          tags: ["react", "nextjs"],
          active: true,
          createdAt: now,
        }),
      ],
    });
    const result = await getMatchedOpportunities(["react", "nextjs"]);
    expect(result[0]!.title).toBe("Two Tags");
    expect(result[1]!.title).toBe("One Tag");
  });

  it("gives recency bonus for opportunities within 7 days", async () => {
    const recent = new Date();
    const old = new Date("2020-01-01");
    setSnap({
      docs: [
        makeDocSnap("o-old", {
          title: "Old",
          tags: ["react"],
          active: true,
          createdAt: old,
        }),
        makeDocSnap("o-recent", {
          title: "Recent",
          tags: ["react"],
          active: true,
          createdAt: recent,
        }),
      ],
    });
    const result = await getMatchedOpportunities(["react"]);
    expect(result[0]!.title).toBe("Recent");
  });

  it("gives deadline bonus", async () => {
    const now = new Date();
    setSnap({
      docs: [
        makeDocSnap("o-nod", {
          title: "No Deadline",
          tags: ["react"],
          active: true,
          createdAt: now,
        }),
        makeDocSnap("o-dl", {
          title: "Has Deadline",
          tags: ["react"],
          active: true,
          createdAt: now,
          deadline: "2026-04-01",
        }),
      ],
    });
    const result = await getMatchedOpportunities(["react"]);
    expect(result[0]!.title).toBe("Has Deadline");
  });

  it("returns all active opportunities even with many tags", async () => {
    const manyTags = Array.from({ length: 40 }, (_, i) => `tag-${i}`);
    setSnap({ docs: [] });
    const result = await getMatchedOpportunities(manyTags);
    // No array-contains-any filter — all active opps fetched
    expect(wasCalledWith(whereSpy, "active", "==", true)).toBe(true);
    expect(result).toHaveLength(0);
  });
});

// =====================================================================
// listApplications
// =====================================================================
describe("listApplications", () => {
  it("returns all applications when no status filter", async () => {
    setSnap({
      docs: [makeDocSnap("app-1", { name: "App1", status: "pending" })],
    });
    const result = await listApplications();
    expect(result).toHaveLength(1);
    expect(wasCalledWith(collectionSpy, "applications")).toBe(true);
    expect(wasCalledWith(orderBySpy, "createdAt", "desc")).toBe(true);
  });

  it("filters by status when provided", async () => {
    setSnap({
      docs: [makeDocSnap("app-2", { name: "App2", status: "accepted" })],
    });
    const result = await listApplications("accepted");
    expect(result).toHaveLength(1);
    expect(wasCalledWith(whereSpy, "status", "==", "accepted")).toBe(true);
  });
});

// =====================================================================
// updateApplicationStatus
// =====================================================================
describe("updateApplicationStatus", () => {
  it("updates status and reviewer info", async () => {
    await updateApplicationStatus("app-1", "accepted", "admin-1");
    expect(mockDocRef.update).toHaveBeenCalledWith({
      status: "accepted",
      reviewedBy: "admin-1",
      reviewedAt: "SERVER_TIMESTAMP",
    });
  });

  it("includes podId when provided", async () => {
    await updateApplicationStatus("app-2", "accepted", "admin-1", "pod-5");
    expect(mockDocRef.update).toHaveBeenCalledWith(
      expect.objectContaining({ podId: "pod-5" }),
    );
  });

  it("does not include podId when not provided", async () => {
    await updateApplicationStatus("app-3", "rejected", "admin-2");
    const updateArg = (mockDocRef.update as ReturnType<typeof vi.fn>).mock
      .calls[0]![0];
    expect(updateArg).not.toHaveProperty("podId");
  });
});
