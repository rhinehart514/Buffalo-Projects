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
  getBuilderRaw,
  getBuilderWithToken,
  getBuilderByHandle,
  getProjectById,
  createBuilder,
  updateBuilder,
  listBuilders,
  listPublicBuilders,
  dedupeProjectsByCanonicalRef,
  toClientSafeBuilder,
} from "../domainService";
import type { Project } from "@/types/domain";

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

  it("keeps provider ciphertext server-only while exposing API-key presence", async () => {
    const raw = {
      name: "Alice",
      track: "builder",
      githubAccessToken: "github-ciphertext",
      apiKeyHash: "api-key-hash",
      linearAccessToken: "linear-ciphertext",
      linearWebhookSecret: "linear-webhook-ciphertext",
      googleCalendarRefreshToken: "calendar-ciphertext",
      linearWorkspaceName: "Acme",
      unknownCredential: "future-ciphertext",
    };
    mockDocRef.get = vi.fn(async () => ({
      exists: true,
      id: "uid-1",
      data: () => raw,
    }));

    const clientRead = await getBuilder("uid-1");
    expect(clientRead).toMatchObject({
      uid: "uid-1",
      name: "Alice",
      hasApiKey: true,
    });
    expect(clientRead).not.toHaveProperty("githubAccessToken");
    expect(clientRead).not.toHaveProperty("apiKeyHash");
    expect(clientRead).not.toHaveProperty("linearAccessToken");
    expect(clientRead).not.toHaveProperty("linearWebhookSecret");
    expect(clientRead).not.toHaveProperty("googleCalendarRefreshToken");

    const serverRead = await getBuilderRaw("uid-1");
    expect(serverRead).toMatchObject(raw);
    await expect(getBuilderWithToken("uid-1")).resolves.toMatchObject(raw);
  });

  it("projects a raw builder through an explicit client-safe allowlist", () => {
    const projected = toClientSafeBuilder({
      uid: "uid-1",
      name: "Alice",
      handle: "alice",
      email: "alice@example.com",
      track: "builder",
      role: "builder",
      mode: "solo",
      tags: [],
      privacy: "private",
      githubAccessToken: "github-ciphertext",
      apiKeyHash: "api-key-hash",
      linearAccessToken: "linear-ciphertext",
      linearWebhookSecret: "linear-webhook-ciphertext",
      googleCalendarRefreshToken: "calendar-ciphertext",
      shareToken: "profile-token",
      linearWorkspaceName: "Acme",
      unknownCredential: "future-ciphertext",
    } as any);

    expect(projected).toMatchObject({
      uid: "uid-1",
      name: "Alice",
      email: "alice@example.com",
      hasApiKey: true,
    });
    expect(projected).not.toHaveProperty("githubAccessToken");
    expect(projected).not.toHaveProperty("apiKeyHash");
    expect(projected).not.toHaveProperty("linearAccessToken");
    expect(projected).not.toHaveProperty("linearWebhookSecret");
    expect(projected).not.toHaveProperty("googleCalendarRefreshToken");
    expect(projected).not.toHaveProperty("shareToken");
    expect(projected).not.toHaveProperty("linearWorkspaceName");
    expect(projected).not.toHaveProperty("unknownCredential");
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
    expect(result.privacy).toBe("private");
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
// dedupeProjectsByCanonicalRef (co-ownership count-once rule)
// =====================================================================
describe("dedupeProjectsByCanonicalRef", () => {
  const make = (builderId: string, id: string): Project =>
    ({ builderId, id }) as Project;

  it("keeps a co-owned project once even if it appears for several owners", () => {
    // The same canonical project (storage-1/p1) surfaced for two co-owners,
    // plus each owner's own solo project.
    const projects = [
      make("storage-1", "p1"),
      make("storage-1", "solo-a"),
      make("storage-1", "p1"), // duplicate of the shared project
      make("storage-2", "solo-b"),
    ];

    const unique = dedupeProjectsByCanonicalRef(projects);

    expect(unique).toHaveLength(3);
    expect(unique.filter((p) => p.id === "p1")).toHaveLength(1);
  });

  it("treats same id under different storage owners as distinct", () => {
    const projects = [make("storage-1", "p1"), make("storage-2", "p1")];
    expect(dedupeProjectsByCanonicalRef(projects)).toHaveLength(2);
  });
});
