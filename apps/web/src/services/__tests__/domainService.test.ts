import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Builder, Project } from "@/types/domain";

type MockData = Record<string, unknown>;

interface MockDocumentReference {
  get: () => Promise<MockDocumentSnapshot>;
  set: (data: unknown) => Promise<void>;
  update: (data: unknown) => Promise<void>;
  delete: () => Promise<void>;
  collection: (...path: unknown[]) => MockQuery;
}

interface MockDocumentSnapshot {
  id?: string;
  exists?: boolean;
  data?: () => MockData;
  ref?: MockDocumentReference;
}

interface MockQuerySnapshot {
  docs: MockDocumentSnapshot[];
  empty?: boolean;
}

interface MockQuery {
  where: (...args: unknown[]) => MockQuery;
  orderBy: (...args: unknown[]) => MockQuery;
  limit: (...args: unknown[]) => MockQuery;
  get: () => Promise<MockQuerySnapshot>;
  add: (data: MockData) => Promise<MockDocumentSnapshot>;
  doc: (...path: unknown[]) => MockDocumentReference;
}

interface CallSpy {
  mock: { calls: readonly unknown[][] };
  mockClear: () => void;
}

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
  setSnap,
  setSnaps,
} = vi.hoisted(() => {
  const _mockFieldValue = {
    serverTimestamp: () => "SERVER_TIMESTAMP",
    arrayUnion: (...args: unknown[]) => ({ _arrayUnion: args }),
  };

  const _mockDocRef: MockDocumentReference = {
    get: async () => ({ exists: false }),
    set: async () => {},
    update: async () => {},
    delete: async () => {},
    collection: (..._args: unknown[]) => _q,
  };

  // Shared mutable snap that get() returns — tests set this via setSnap
  let _snap: MockQuerySnapshot = { docs: [], empty: true };
  let _snapQueue: Array<MockQuerySnapshot | Error> = [];

  // Chainable query — every method returns the same object
  const _whereSpy = vi.fn((..._args: unknown[]): MockQuery => _q);
  const _orderBySpy = vi.fn((..._args: unknown[]): MockQuery => _q);
  const _limitSpy = vi.fn((..._args: unknown[]): MockQuery => _q);
  const _getSpy = vi.fn(async () => {
    const next = _snapQueue.shift();
    if (next instanceof Error) {
      throw next;
    }
    return next ?? _snap;
  });
  const _addSpy = vi.fn(async (data: MockData) => ({
    id: "new-doc-id",
    exists: true,
    data: () => data,
  }));
  const _docSpy = vi.fn((..._args: unknown[]) => _mockDocRef);

  const _q: MockQuery = {
    where: _whereSpy,
    orderBy: _orderBySpy,
    limit: _limitSpy,
    get: _getSpy,
    add: _addSpy,
    doc: _docSpy,
  };

  const _collectionSpy = vi.fn((..._args: unknown[]) => _q);

  return {
    mockFieldValue: _mockFieldValue,
    mockDocRef: _mockDocRef,
    collectionSpy: _collectionSpy,
    whereSpy: _whereSpy,
    orderBySpy: _orderBySpy,
    limitSpy: _limitSpy,
    _getSpy: _getSpy,
    setSnap: (s: MockQuerySnapshot) => {
      _snap = s;
    },
    setSnaps: (snaps: Array<MockQuerySnapshot | Error>) => {
      _snapQueue = [...snaps];
    },
  };
});

vi.mock("firebase-admin/firestore", () => ({
  FieldValue: mockFieldValue,
}));

vi.mock("@/services/firebaseAdmin", () => ({
  adminDb: {
    collection: collectionSpy,
    collectionGroup: (..._args: unknown[]) => ({
      where: whereSpy,
      get: _getSpy,
    }),
  },
}));

// ── Import under test ────────────────────────────────────────────────
import {
  getBuilder,
  getBuilderRaw,
  getBuilderWithToken,
  getBuilderSummaries,
  getBuilderByHandle,
  getProjectById,
  getBuilderProjects,
  createBuilder,
  updateBuilder,
  listBuilders,
  listPublicBuilders,
  listActiveBuilders,
  dedupeProjectsByCanonicalRef,
  isProjectVisibleOnBuilderPage,
  getProjectOwnerCredits,
  toClientSafeBuilder,
} from "../domainService";
// ── Helpers ──────────────────────────────────────────────────────────
function makeDocSnap(id: string, data: MockData): MockDocumentSnapshot {
  return { id, data: () => data };
}

function makeExistingDocSnap(id: string, data: MockData): MockDocumentSnapshot {
  return { id, exists: true, data: () => data };
}

function wasCalledWith(spy: CallSpy, ...expected: unknown[]) {
  return spy.mock.calls.some((call) =>
    expected.every((arg, i) => {
      if (typeof arg === "object" && arg !== null) {
        return JSON.stringify(call[i]) === JSON.stringify(arg);
      }
      return call[i] === arg;
    }),
  );
}

describe("co-owner public page presence", () => {
  const sharedProject = {
    builderId: "storage-owner",
    coOwnerIds: ["co-owner"],
    ownerPageHidden: [],
  } satisfies Pick<
    Project,
    "builderId" | "coOwnerIds" | "ownerPageHidden" | "ownerPageVisible"
  >;

  it("fails closed when a co-owner has not explicitly published", () => {
    expect(isProjectVisibleOnBuilderPage(sharedProject, "co-owner")).toBe(
      false,
    );
  });

  it("allows an explicit co-owner publication while retaining storage-owner access", () => {
    expect(
      isProjectVisibleOnBuilderPage(
        { ...sharedProject, ownerPageVisible: ["co-owner"] },
        "co-owner",
      ),
    ).toBe(true);
    expect(isProjectVisibleOnBuilderPage(sharedProject, "storage-owner")).toBe(
      true,
    );
  });

  it("lets a later hide override an earlier explicit publication", () => {
    expect(
      isProjectVisibleOnBuilderPage(
        {
          ...sharedProject,
          ownerPageVisible: ["co-owner"],
          ownerPageHidden: ["co-owner"],
        },
        "co-owner",
      ),
    ).toBe(false);
  });

  it("does not resolve a co-owner identity or credit before publication", async () => {
    mockDocRef.get = vi.fn(async () => ({
      exists: true,
      data: () => ({ name: "Builder", handle: "builder" }),
    }));

    await expect(getProjectOwnerCredits(sharedProject)).resolves.toHaveLength(
      1,
    );
    await expect(
      getProjectOwnerCredits({
        ...sharedProject,
        ownerPageVisible: ["co-owner"],
      }),
    ).resolves.toHaveLength(2);
  });
});

beforeEach(() => {
  setSnap({ docs: [], empty: true });
  setSnaps([]);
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

  it("normalizes a legacy free-text school without exposing the old field", async () => {
    mockDocRef.get = vi.fn(async () => ({
      exists: true,
      id: "uid-school",
      data: () => ({ name: "Student", school: "University at Buffalo" }),
    }));

    const result = await getBuilder("uid-school");
    expect(result).toMatchObject({
      uid: "uid-school",
      schoolName: "University at Buffalo",
    });
    expect(result?.school).toBeUndefined();
  });

  it("projects a raw builder through an explicit client-safe allowlist", () => {
    const rawBuilder: Builder & Record<string, unknown> = {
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
      createdAt: new Date("2026-05-01"),
      lastActiveAt: new Date("2026-05-02"),
    };
    const projected = toClientSafeBuilder(rawBuilder);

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

  it("returns null-filled summaries for missing builders without exposing extra fields", async () => {
    mockDocRef.get = vi
      .fn()
      .mockResolvedValueOnce({
        exists: true,
        id: "builder-a",
        data: () => ({
          name: "Builder A",
          handle: "builder-a",
          location: "Buffalo",
          oneLiner: "Makes useful things.",
          apiKeyHash: "secret",
        }),
      })
      .mockResolvedValueOnce({ exists: false });

    await expect(
      getBuilderSummaries(["builder-a", "", "builder-a", "builder-b"]),
    ).resolves.toEqual({
      "builder-a": {
        builderId: "builder-a",
        name: "Builder A",
        handle: "builder-a",
        avatarUrl: null,
        location: "Buffalo",
        oneLiner: "Makes useful things.",
      },
      "builder-b": {
        builderId: "builder-b",
        name: null,
        handle: null,
        avatarUrl: null,
        location: null,
        oneLiner: null,
      },
    });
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
        id: "forged-project-id",
        builderId: "forged-builder-id",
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

  it("resolves a co-owned project by canonical storage owner and fails closed on malformed arrays", async () => {
    mockDocRef.get = vi.fn(async () => ({ exists: false }));
    setSnap({
      empty: false,
      docs: [
        {
          id: "shared-project",
          data: () => ({
            title: "Shared proof",
            coOwnerIds: "not-an-array",
            ownerPageVisible: ["co-owner"],
            createdAt: { toDate: () => new Date("2026-05-01") },
            lastActiveAt: { toDate: () => new Date("2026-05-02") },
          }),
          ref: { parent: { parent: { id: "storage-owner" } } },
        },
      ],
    });

    const result = await getProjectById("co-owner", "shared-project");

    expect(result).toMatchObject({
      id: "shared-project",
      builderId: "storage-owner",
      coOwnerIds: [],
      ownerPageHidden: [],
    });
  });

  it("returns null when a co-owner lookup finds no matching project", async () => {
    mockDocRef.get = vi.fn(async () => ({ exists: false }));
    setSnap({ empty: true, docs: [] });

    await expect(
      getProjectById("co-owner", "missing-project"),
    ).resolves.toBeNull();
  });
});

describe("getBuilderProjects", () => {
  it("keeps own order, removes duplicate co-owned rows, and sorts shared rows by activity", async () => {
    const project = (id: string, activeAt: string, storageOwner?: string) => ({
      id,
      data: () => ({
        title: id,
        createdAt: { toDate: () => new Date(activeAt) },
        lastActiveAt: { toDate: () => new Date(activeAt) },
      }),
      ref: { parent: { parent: { id: storageOwner ?? "builder-1" } } },
    });
    setSnaps([
      { docs: [project("own-project", "2026-05-01")] },
      {
        docs: [
          project("own-project", "2026-05-03", "builder-1"),
          project("shared-old", "2026-05-02", "storage-owner"),
          project("shared-new", "2026-05-04", "storage-owner"),
        ],
      },
    ]);

    await expect(getBuilderProjects("builder-1")).resolves.toMatchObject([
      { id: "own-project", builderId: "builder-1" },
      { id: "shared-new", builderId: "storage-owner" },
      { id: "shared-old", builderId: "storage-owner" },
    ]);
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

  it("falls back when the ordered public query needs a missing index and sorts mixed timestamp shapes", async () => {
    // Firestore uses code 9 for a failed composite-index query.
    const missingIndex = Object.assign(new Error("missing index"), { code: 9 });
    setSnaps([
      missingIndex,
      {
        docs: [
          makeDocSnap("date", {
            name: "Date",
            lastActiveAt: new Date("2026-05-01"),
          }),
          makeDocSnap("timestamp", {
            name: "Timestamp",
            lastActiveAt: { toDate: () => new Date("2026-05-03") },
          }),
        ],
      },
      {
        docs: [
          makeDocSnap("string", {
            name: "String",
            lastActiveAt: "2026-05-02T00:00:00.000Z",
          }),
          makeDocSnap("number", { name: "Number", lastActiveAt: 0 }),
        ],
      },
    ]);

    await expect(listPublicBuilders()).resolves.toMatchObject([
      { uid: "timestamp" },
      { uid: "string" },
      { uid: "date" },
      { uid: "number" },
    ]);
  });
});

describe("listActiveBuilders", () => {
  it("returns only the safe builder projection from the activity query", async () => {
    setSnap({
      docs: [
        makeDocSnap("active-builder", {
          name: "Active",
          lastActiveAt: new Date("2026-08-25"),
          apiKeyHash: "secret",
        }),
      ],
    });

    await expect(listActiveBuilders()).resolves.toEqual([
      {
        uid: "active-builder",
        name: "Active",
        lastActiveAt: new Date("2026-08-25"),
        hasApiKey: true,
      },
    ]);
    expect(wasCalledWith(whereSpy, "lastActiveAt", ">=")).toBe(true);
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
