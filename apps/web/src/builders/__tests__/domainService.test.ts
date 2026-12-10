import { beforeEach, describe, expect, it, vi } from "vitest";

import { BuilderHydrationError } from "@/domain/builderHydration";
import type { Builder } from "@/domain/builderContract";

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

  let _snap: MockQuerySnapshot = { docs: [], empty: true };
  let _snapQueue: Array<MockQuerySnapshot | Error> = [];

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
vi.mock("@/builders/identity", () => ({
  createBuilderWithReservedHandle,
}));

import {
  getBuilder,
  createBuilder,
  patchBuilder,
  mergeBuilderScanIgnoreKeys,
  toClientSafeBuilder,
} from "../service";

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
