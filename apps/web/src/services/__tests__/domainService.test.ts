import { beforeEach, describe, expect, it, vi } from "vitest";

import { BuilderHydrationError } from "@/domain/builderHydration";
import type { Builder } from "@/domain/builderContract";
import type { Project } from "@/domain/projectContract";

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
  createBuilderWithReservedHandle,
  runTransactionSpy,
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
  const _transaction = {
    get: vi.fn(
      async (ref: MockDocumentReference): Promise<MockDocumentSnapshot> =>
        ref.get(),
    ),
    update: vi.fn(
      async (ref: MockDocumentReference, data: unknown): Promise<void> =>
        ref.update(data),
    ),
  };
  const _runTransactionSpy = vi.fn(
    async <T>(callback: (transaction: typeof _transaction) => Promise<T>) =>
      callback(_transaction),
  );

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
    createBuilderWithReservedHandle: vi.fn(async () => undefined),
    runTransactionSpy: _runTransactionSpy,
  };
});

vi.mock("firebase-admin/firestore", () => ({
  FieldValue: mockFieldValue,
}));

vi.mock("@/services/firebaseAdmin", () => ({
  adminDb: {
    collection: collectionSpy,
    runTransaction: runTransactionSpy,
    collectionGroup: (..._args: unknown[]) => ({
      where: whereSpy,
      get: _getSpy,
    }),
  },
}));
vi.mock("@/services/builderIdentityService", () => ({
  createBuilderWithReservedHandle,
}));

// ── Import under test ────────────────────────────────────────────────
import {
  getProjectById,
  getBuilderProjects,
  isProjectVisibleOnBuilderPage,
} from "@/projects/repository";
import {
  getBuilder,
  getBuilderByHandle,
  createBuilder,
  patchBuilder,
  mergeBuilderScanIgnoreKeys,
  listBuilders,
  listPublicBuilders,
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

  it("does not publish a Project on an unrelated Builder page", () => {
    expect(isProjectVisibleOnBuilderPage(sharedProject, "stranger")).toBe(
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
      data: () => ({ name: "Builder", handle: "builder", privacy: "public" }),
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

  it.each(["private", "link"] as const)(
    "never credits a %s co-owner on another Builder's page",
    async (privacy) => {
      // Reads alternate storage owner, co-owner (Promise.all order).
      let readIndex = 0;
      mockDocRef.get = vi.fn(async () => {
        const isStorageOwner = readIndex++ % 2 === 0;
        return {
          exists: true,
          id: isStorageOwner ? "storage-owner" : "co-owner",
          data: () =>
            isStorageOwner
              ? { name: "Owner", handle: "owner", privacy: "public" }
              : { name: "Quiet Co-owner", handle: "quiet", privacy },
        };
      });
      const published = {
        ...sharedProject,
        ownerPageVisible: ["co-owner"],
        ownerContributions: { "co-owner": "secret role" },
      };

      const onOwnerPage = await getProjectOwnerCredits(published, {
        pageOwnerUid: "storage-owner",
      });
      expect(onOwnerPage.map((c) => c.uid)).toEqual(["storage-owner"]);
      expect(JSON.stringify(onOwnerPage)).not.toContain("secret role");

      // The co-owner's own page may still show themselves.
      const onCoOwnerPage = await getProjectOwnerCredits(published, {
        pageOwnerUid: "co-owner",
      });
      expect(onCoOwnerPage.map((c) => c.uid)).toEqual([
        "storage-owner",
        "co-owner",
      ]);
    },
  );

  it("omits a storage owner who hid the Project from their own page", async () => {
    mockDocRef.get = vi.fn(async () => ({
      exists: true,
      data: () => ({ name: "Builder", handle: "builder", privacy: "public" }),
    }));
    const credits = await getProjectOwnerCredits(
      {
        ...sharedProject,
        ownerPageVisible: ["co-owner"],
        ownerPageHidden: ["storage-owner"],
      },
      { pageOwnerUid: "co-owner" },
    );
    expect(credits.map((c) => c.uid)).toEqual(["co-owner"]);
  });

  it.each([
    ["suspended", { status: "suspended" }],
    ["deleted", { status: "deleted" }],
    ["disabled status", { status: "disabled" }],
    ["legacy disabled flag", { disabled: true }],
  ])(
    "omits a published co-owner and contribution after %s revocation",
    async (_label, revokedState) => {
      let readIndex = 0;
      mockDocRef.get = vi.fn(async () => {
        const isStorageOwner = readIndex++ === 0;
        return {
          exists: true,
          id: isStorageOwner ? "storage-owner" : "co-owner",
          data: () =>
            isStorageOwner
              ? {
                  name: "Active Owner",
                  handle: "active-owner",
                  privacy: "public",
                }
              : {
                  name: "Revoked Co-owner",
                  handle: "revoked-co-owner",
                  privacy: "public",
                  ...revokedState,
                },
        };
      });

      await expect(
        getProjectOwnerCredits({
          ...sharedProject,
          ownerPageVisible: ["co-owner"],
          ownerContributions: {
            "co-owner": "Should no longer be public",
          },
        }),
      ).resolves.toEqual([
        expect.objectContaining({
          uid: "storage-owner",
          handle: "active-owner",
          isStorageOwner: true,
        }),
      ]);
    },
  );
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
    expect(result).toMatchObject({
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

  it("fails closed instead of treating a malformed stored Builder as missing", async () => {
    mockDocRef.get = vi.fn(async () => ({
      exists: true,
      id: "malformed-owner",
      data: () => ({ name: 42, tags: "not-an-array" }),
    }));

    await expect(getBuilder("malformed-owner")).rejects.toBeInstanceOf(
      BuilderHydrationError,
    );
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
      webhookTokenHash: "webhook-token-hash",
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
    expect(clientRead).not.toHaveProperty("webhookTokenHash");
    expect(clientRead).not.toHaveProperty("unknownCredential");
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

  it("projects through an explicit browser allowlist and keeps the share token server-only", () => {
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
      webhookTokenHash: "webhook-token-hash",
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
    expect(projected).not.toHaveProperty("webhookTokenHash");
    expect(projected).not.toHaveProperty("shareToken");
    expect(projected).not.toHaveProperty("linearWorkspaceName");
    expect(projected).not.toHaveProperty("unknownCredential");
  });
});

// =====================================================================
// getBuilderByHandle
// =====================================================================
describe("getBuilderByHandle", () => {
  it("uses the authoritative handle index instead of an arbitrary duplicate", async () => {
    mockDocRef.get = vi
      .fn()
      .mockResolvedValueOnce({
        exists: true,
        data: () => ({ uid: "indexed-owner" }),
      })
      .mockResolvedValueOnce({
        exists: true,
        id: "indexed-owner",
        data: () => ({
          name: "Indexed Owner",
          handle: "bob",
          privacy: "public",
        }),
      });
    setSnap({
      empty: false,
      docs: [
        makeDocSnap("legacy-duplicate", {
          name: "Legacy Duplicate",
          handle: "bob",
          privacy: "public",
        }),
      ],
    });

    await expect(getBuilderByHandle("bob")).resolves.toMatchObject({
      uid: "indexed-owner",
      name: "Indexed Owner",
    });
    expect(whereSpy).not.toHaveBeenCalled();
  });

  it("fails closed when the indexed Builder no longer owns the handle", async () => {
    mockDocRef.get = vi
      .fn()
      .mockResolvedValueOnce({
        exists: true,
        data: () => ({ uid: "indexed-owner" }),
      })
      .mockResolvedValueOnce({
        exists: true,
        id: "indexed-owner",
        data: () => ({
          name: "Indexed Owner",
          handle: "different-handle",
          privacy: "public",
        }),
      });

    await expect(getBuilderByHandle("bob")).resolves.toBeNull();
    expect(whereSpy).not.toHaveBeenCalled();
  });

  it("fails closed for ambiguous legacy duplicates without an index", async () => {
    setSnap({
      empty: false,
      docs: [
        makeDocSnap("legacy-a", { handle: "bob", privacy: "public" }),
        makeDocSnap("legacy-b", { handle: "bob", privacy: "public" }),
      ],
    });

    await expect(getBuilderByHandle("bob")).resolves.toBeNull();
    expect(wasCalledWith(limitSpy, 2)).toBe(true);
  });

  it("returns builder when handle matches a public profile", async () => {
    setSnap({
      empty: false,
      docs: [
        makeDocSnap("uid-2", { name: "Bob", handle: "bob", privacy: "public" }),
      ],
    });

    const result = await getBuilderByHandle("bob");
    expect(result).toMatchObject({
      uid: "uid-2",
      name: "Bob",
      handle: "bob",
      privacy: "public",
      hasApiKey: false,
    });
    expect(wasCalledWith(whereSpy, "handle", "==", "bob")).toBe(true);
  });

  it("uses the document id for public composition even when stored uid is forged", async () => {
    setSnap({
      empty: false,
      docs: [
        makeDocSnap("path-owner", {
          uid: "forged-owner",
          name: "Path Owner",
          handle: "path-owner",
          privacy: "public",
        }),
      ],
    });

    await expect(getBuilderByHandle("path-owner")).resolves.toMatchObject({
      uid: "path-owner",
      handle: "path-owner",
    });
  });

  it("returns no public Builder for a malformed matching document", async () => {
    setSnap({
      empty: false,
      docs: [
        makeDocSnap("malformed-owner", {
          name: 42,
          handle: "malformed-owner",
          privacy: "public",
        }),
      ],
    });

    await expect(getBuilderByHandle("malformed-owner")).resolves.toBeNull();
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
    expect(result).toMatchObject({
      uid: "uid-2b",
      name: "Bob2",
      handle: "bob2",
      privacy: "public",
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

    expect(result).toMatchObject({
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

  it.each(["suspended", "deleted", "disabled", "deleting"])(
    "does not return a %s Builder even to includePrivate callers",
    async (status) => {
      setSnap({
        empty: false,
        docs: [
          makeDocSnap("uid-disabled", {
            handle: "disabled-builder",
            privacy: "public",
            status,
          }),
        ],
      });

      await expect(
        getBuilderByHandle("disabled-builder", { includePrivate: true }),
      ).resolves.toBeNull();
    },
  );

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

    expect(result).toMatchObject({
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
    const quarantine = vi.spyOn(console, "error").mockImplementation(() => {});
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

    expect(result).toBeNull();
    expect(quarantine).toHaveBeenCalledWith(
      "[projects] quarantined malformed persisted Project",
      { projectId: "shared-project", field: "coOwnerIds" },
    );
    quarantine.mockRestore();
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

  it("defaults to solo mode", async () => {
    const result = await createBuilder({
      uid: "uid-5",
      name: "Solo Sam",
      email: "sam@example.com",
      track: "builder",
    });
    expect(result.mode).toBe("solo");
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

  it("delegates atomic Builder creation and handle reservation", async () => {
    await createBuilder({
      uid: "uid-10",
      name: "Timestamp Tom",
      email: "tom@example.com",
      track: "builder",
    });
    expect(createBuilderWithReservedHandle).toHaveBeenCalledWith(
      "uid-10",
      "timestamp-tom",
      expect.objectContaining({
        name: "Timestamp Tom",
        privacy: "private",
      }),
      undefined,
    );
  });

  it("normalizes a valid avatar URL and rejects unsafe creation before reserving a handle", async () => {
    createBuilderWithReservedHandle.mockClear();

    const builder = await createBuilder({
      uid: "uid-avatar",
      name: "Avatar Alice",
      email: "alice@example.com",
      track: "builder",
      avatarUrl: " https://images.example.com/alice.png ",
    });

    expect(builder.avatarUrl).toBe("https://images.example.com/alice.png");
    await expect(
      createBuilder({
        uid: "uid-unsafe-avatar",
        name: "Unsafe Alice",
        email: "unsafe@example.com",
        track: "builder",
        avatarUrl: "data:image/svg+xml,unsafe",
      }),
    ).rejects.toThrow("avatarUrl must be an absolute http(s) URL");
    expect(createBuilderWithReservedHandle).toHaveBeenCalledTimes(1);
  });
});

// =====================================================================
// patchBuilder
// =====================================================================
describe("patchBuilder", () => {
  beforeEach(() => {
    mockDocRef.get = vi.fn(async () => ({
      exists: true,
      id: "uid-1",
      data: () => ({ status: "active" }),
    }));
  });

  it("calls update with data and serverTimestamp for lastActiveAt", async () => {
    await patchBuilder("uid-1", { name: "Updated" });
    expect(mockDocRef.update).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Updated",
        lastActiveAt: "SERVER_TIMESTAMP",
      }),
    );
  });

  it("merges scan-ignore keys from the current transaction snapshot", async () => {
    mockDocRef.get = vi.fn(async () => ({
      exists: true,
      id: "uid-1",
      data: () => ({ status: "active", scanIgnoreKeys: ["existing", "same"] }),
    }));
    await expect(
      mergeBuilderScanIgnoreKeys("uid-1", ["same", "new-key"]),
    ).resolves.toEqual(["existing", "same", "new-key"]);
    expect(mockDocRef.update).toHaveBeenCalledWith(
      expect.objectContaining({
        scanIgnoreKeys: ["existing", "same", "new-key"],
      }),
    );
  });

  it.each([
    "uid",
    "handle",
    "email",
    "privacy",
    "role",
    "status",
    "hasApiKey",
    "shareToken",
    "lastActiveAt",
    "apiKeyHash",
    "apiKeyExpiresAt",
    "webhookTokenHash",
    "githubAccessToken",
  ])("rejects forbidden field %s before writing", async (field) => {
    await expect(
      patchBuilder("uid-1", { [field]: "FORBIDDEN_SENTINEL" } as never),
    ).rejects.toThrow(`Unsupported Builder patch fields: ${field}`);
    expect(mockDocRef.update).not.toHaveBeenCalled();
  });

  it("normalizes safe URL patches and preserves explicit empty clears", async () => {
    await patchBuilder("uid-1", {
      projectUrl: " https://example.com/project ",
      githubRepoUrl: "",
      avatarUrl: "http://images.example.com/avatar.png",
      socialLinks: {
        website: " https://example.com ",
        github: "",
      },
    });

    expect(mockDocRef.update).toHaveBeenCalledWith(
      expect.objectContaining({
        projectUrl: "https://example.com/project",
        githubRepoUrl: "",
        avatarUrl: "http://images.example.com/avatar.png",
        socialLinks: {
          website: "https://example.com",
          github: "",
        },
      }),
    );
  });

  it.each([
    ["projectUrl", "javascript:alert(1)"],
    ["githubRepoUrl", "data:text/html,unsafe"],
    ["avatarUrl", "not a url"],
  ])("rejects unsafe %s patches before writing", async (field, value) => {
    await expect(
      patchBuilder("uid-1", { [field]: value } as never),
    ).rejects.toThrow(`${field} must be an absolute http(s) URL`);
    expect(mockDocRef.update).not.toHaveBeenCalled();
  });

  it("rejects unsafe, malformed, or unknown social URL fields before writing", async () => {
    await expect(
      patchBuilder("uid-1", {
        socialLinks: { website: "javascript:alert(1)" },
      }),
    ).rejects.toThrow("socialLinks.website must be an absolute http(s) URL");
    await expect(
      patchBuilder("uid-1", {
        socialLinks: { website: 42 } as never,
      }),
    ).rejects.toThrow("socialLinks.website must be an absolute http(s) URL");
    await expect(
      patchBuilder("uid-1", {
        socialLinks: { mastodon: "https://social.example/@alice" } as never,
      }),
    ).rejects.toThrow("Unsupported Builder social link fields: mastodon");
    expect(mockDocRef.update).not.toHaveBeenCalled();
  });

  it("rejects unsafe GitHub stat repo URLs before writing", async () => {
    await expect(
      patchBuilder("uid-1", {
        githubStats: {
          topRepos: [{ url: "javascript:alert(1)" }],
        } as never,
      }),
    ).rejects.toThrow(
      "githubStats.topRepos[0].url must be an absolute http(s) URL",
    );
    expect(mockDocRef.update).not.toHaveBeenCalled();
  });

  it("rejects a write after account deletion has entered its lifecycle barrier", async () => {
    mockDocRef.get = vi.fn(async () => ({
      exists: true,
      id: "uid-1",
      data: () => ({ status: "deleting" }),
    }));

    await expect(patchBuilder("uid-1", { name: "Too late" })).rejects.toThrow(
      "Builder is not available for writes",
    );
    expect(mockDocRef.update).not.toHaveBeenCalled();
  });
});

// =====================================================================
// listBuilders
// =====================================================================
describe("listBuilders", () => {
  it("lists all builders", async () => {
    setSnap({
      docs: [makeDocSnap("a", { name: "A" }), makeDocSnap("b", { name: "B" })],
    });
    const result = await listBuilders();
    expect(result).toHaveLength(2);
    expect(result[0]).toMatchObject({ uid: "a", name: "A", hasApiKey: false });
  });

  it("surfaces malformed admin rows instead of returning unchecked data", async () => {
    setSnap({ docs: [makeDocSnap("bad", { name: false })] });

    await expect(listBuilders()).rejects.toBeInstanceOf(BuilderHydrationError);
  });
});

// =====================================================================
// listPublicBuilders
// =====================================================================
describe("listPublicBuilders", () => {
  it("queries for public profiles and deduplicates results", async () => {
    setSnap({
      docs: [
        makeDocSnap("p1", {
          privacy: "public",
          name: "Public",
          lastActiveAt: new Date(),
        }),
      ],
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

  it("filters suspended Builders from public query results", async () => {
    setSnap({
      docs: [
        makeDocSnap("active", {
          privacy: "public",
          name: "Active",
          status: "active",
        }),
        makeDocSnap("suspended", {
          privacy: "public",
          name: "Suspended",
          status: "suspended",
        }),
      ],
    });

    await expect(listPublicBuilders()).resolves.toMatchObject([
      { uid: "active" },
    ]);
  });

  it("quarantines malformed public rows while preserving valid siblings", async () => {
    setSnap({
      docs: [
        makeDocSnap("malformed", {
          name: { unexpected: true },
          handle: "malformed",
          privacy: "public",
        }),
        makeDocSnap("valid", {
          name: "Valid",
          handle: "valid",
          privacy: "public",
        }),
      ],
    });

    await expect(listPublicBuilders()).resolves.toMatchObject([
      { uid: "valid", handle: "valid" },
    ]);
  });

  it("falls back when the ordered public query needs a missing index and sorts mixed timestamp shapes", async () => {
    // Firestore uses code 9 for a failed composite-index query.
    const missingIndex = Object.assign(new Error("missing index"), { code: 9 });
    setSnaps([
      missingIndex,
      {
        docs: [
          makeDocSnap("date", {
            privacy: "public",
            name: "Date",
            lastActiveAt: new Date("2026-05-01"),
          }),
          makeDocSnap("timestamp", {
            privacy: "public",
            name: "Timestamp",
            lastActiveAt: { toDate: () => new Date("2026-05-03") },
          }),
        ],
      },
      {
        docs: [
          makeDocSnap("string", {
            privacy: "public",
            name: "String",
            lastActiveAt: "2026-05-02T00:00:00.000Z",
          }),
          makeDocSnap("number", {
            privacy: "public",
            name: "Number",
            lastActiveAt: 0,
          }),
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

  it("keeps private and directory-opted-out Builders out of the listing", async () => {
    setSnap({
      docs: [
        makeDocSnap("listed", { name: "Listed", privacy: "public" }),
        makeDocSnap("unlisted", {
          name: "Unlisted",
          privacy: "public",
          showInDirectory: false,
        }),
        makeDocSnap("stale-legacy", {
          name: "Stale legacy flag",
          privacy: "private",
          profilePublic: true,
        }),
        makeDocSnap("private-listed", {
          name: "Private but listed",
          privacy: "private",
          showInDirectory: true,
        }),
      ],
    });

    await expect(listPublicBuilders()).resolves.toMatchObject([
      { uid: "listed" },
    ]);
  });
});
