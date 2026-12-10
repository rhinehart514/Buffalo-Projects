import { beforeEach, describe, expect, it, vi } from "vitest";

const { adminDb, queue, tx } = vi.hoisted(() => {
  let reads: unknown[] = [];

  const makeQuery = (path: string) => {
    const query = {
      path,
      where: vi.fn(() => query),
      limit: vi.fn(() => query),
      get: vi.fn(async () => reads.shift()),
    };
    return query;
  };
  const makeCollection = (path: string) => ({
    doc: vi.fn((id = "generated") => {
      const ref = {
        path: `${path}/${id}`,
        collection: vi.fn((child: string) =>
          makeCollection(`${path}/${id}/${child}`),
        ),
        get: vi.fn(async () => reads.shift()),
        update: vi.fn(async () => undefined),
      };
      return ref;
    }),
    where: vi.fn(() => makeQuery(path)),
  });

  const transaction = {
    get: vi.fn(async () => reads.shift()),
    create: vi.fn(),
    set: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  };

  return {
    adminDb: {
      collection: vi.fn((path: string) => makeCollection(path)),
      runTransaction: vi.fn(async (callback) => callback(transaction)),
    },
    queue: (...values: unknown[]) => {
      reads = [...values];
    },
    tx: transaction,
  };
});

vi.mock("firebase-admin/firestore", () => ({
  FieldValue: {
    serverTimestamp: vi.fn(() => "SERVER_TIMESTAMP"),
    delete: vi.fn(() => "DELETE_FIELD"),
  },
}));
vi.mock("@/services/firebaseAdmin", () => ({ adminDb }));

import {
  changeBuilderHandle,
  clearBuilderPublication,
  createBuilderWithReservedHandle,
  getBuilderPrivacyState,
} from "../identity";
import type { BuilderIdentityError } from "../identity";

const document = (
  exists: boolean,
  data: Record<string, unknown> = {},
  id = "document",
) => ({ exists, id, data: () => data });
const query = (
  docs: Array<{ id: string; data?: () => Record<string, unknown> }> = [],
  size = docs.length,
) => ({ empty: docs.length === 0, docs, size });

describe("builderIdentityService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    queue();
  });

  it("clears an older page choice to private and revokes its share token", async () => {
    queue(document(true, { privacy: "link", shareToken: "old-token" }));

    await expect(clearBuilderPublication("builder-1")).resolves.toEqual({
      privacy: "private",
    });
    expect(tx.update).toHaveBeenCalledWith(
      expect.objectContaining({ path: "builders/builder-1" }),
      expect.objectContaining({
        privacy: "private",
        shareToken: "DELETE_FIELD",
      }),
    );
  });

  it("refuses to clear a missing or disabled Builder", async () => {
    queue(document(false));
    await expect(clearBuilderPublication("builder-1")).rejects.toMatchObject<
      Partial<BuilderIdentityError>
    >({ code: "BUILDER_NOT_FOUND" });

    vi.clearAllMocks();
    queue(document(true, { status: "deleting" }));
    await expect(clearBuilderPublication("builder-1")).rejects.toMatchObject<
      Partial<BuilderIdentityError>
    >({ code: "BUILDER_DISABLED" });
    expect(tx.update).not.toHaveBeenCalled();
  });

  it("reads a stored link choice without ever returning its token", async () => {
    queue(
      document(true, {
        privacy: "link",
        shareToken: "existing-token",
      }),
    );

    await expect(getBuilderPrivacyState("builder-1")).resolves.toEqual({
      privacy: "link",
    });
    expect(tx.update).not.toHaveBeenCalled();
  });

  it("reads the legacy public boolean harmlessly", async () => {
    queue(document(true, { profilePublic: true }));

    await expect(getBuilderPrivacyState("builder-1")).resolves.toEqual({
      privacy: "public",
    });
  });

  it("atomically creates the Builder, handle reservation, and related claim", async () => {
    queue(document(false), document(false), query());
    const relatedRef = { path: "applications/application-1" } as never;

    await createBuilderWithReservedHandle(
      "builder-1",
      "builder-one",
      { name: "Builder One" },
      { ref: relatedRef, data: { inviteStatus: "claimed" } },
    );

    expect(tx.create).toHaveBeenCalledWith(
      expect.objectContaining({ path: "builders/builder-1" }),
      expect.objectContaining({ handle: "builder-one" }),
    );
    expect(tx.create).toHaveBeenCalledWith(
      expect.objectContaining({ path: "handleIndex/builder-one" }),
      expect.objectContaining({ uid: "builder-1" }),
    );
    expect(tx.update).toHaveBeenCalledWith(relatedRef, {
      inviteStatus: "claimed",
    });
  });

  it("rejects a handle claimed by a legacy Builder before creating anything", async () => {
    queue(document(false), document(false), query([{ id: "other-builder" }]));

    await expect(
      createBuilderWithReservedHandle("builder-1", "taken-handle", {
        name: "Builder One",
      }),
    ).rejects.toMatchObject<Partial<BuilderIdentityError>>({
      code: "HANDLE_TAKEN",
    });
    expect(tx.create).not.toHaveBeenCalled();
  });

  it("changes a handle through index, history, and Builder writes together", async () => {
    queue(
      document(true, { handle: "old-handle" }),
      document(false),
      query(),
      query([], 1),
      document(true, { uid: "builder-1" }),
    );

    await expect(
      changeBuilderHandle("builder-1", "new-handle"),
    ).resolves.toEqual({ handle: "new-handle" });
    expect(tx.set).toHaveBeenCalledWith(
      expect.objectContaining({ path: "handleIndex/new-handle" }),
      expect.objectContaining({ uid: "builder-1" }),
    );
    expect(tx.delete).not.toHaveBeenCalled();
    expect(tx.set).toHaveBeenCalledWith(
      expect.objectContaining({ path: "handleIndex/old-handle" }),
      { retiredAt: "SERVER_TIMESTAMP" },
      { merge: true },
    );
    expect(tx.update).toHaveBeenCalledWith(
      expect.objectContaining({ path: "builders/builder-1" }),
      expect.objectContaining({ handle: "new-handle" }),
    );
  });

  it("reserves a legacy unindexed old handle for its owner", async () => {
    queue(
      document(true, { handle: "old-handle" }),
      document(false),
      query(),
      query([], 0),
      document(false),
    );

    await changeBuilderHandle("builder-1", "new-handle");
    expect(tx.set).toHaveBeenCalledWith(
      expect.objectContaining({ path: "handleIndex/old-handle" }),
      expect.objectContaining({
        uid: "builder-1",
        retiredAt: "SERVER_TIMESTAMP",
      }),
    );
  });

  it("leaves an old handle index owned by someone else untouched", async () => {
    queue(
      document(true, { handle: "old-handle" }),
      document(false),
      query(),
      query([], 0),
      document(true, { uid: "other-builder" }),
    );

    await changeBuilderHandle("builder-1", "new-handle");
    expect(tx.set).not.toHaveBeenCalledWith(
      expect.objectContaining({ path: "handleIndex/old-handle" }),
      expect.anything(),
      expect.anything(),
    );
    expect(tx.set).toHaveBeenCalledTimes(2);
  });

  it("refuses a retired handle to anyone but its owner", async () => {
    queue(
      document(true, { handle: "current" }),
      document(true, { uid: "other-builder", retiredAt: "then" }),
      query(),
      query([], 0),
      document(true, { uid: "builder-1" }),
    );

    await expect(
      changeBuilderHandle("builder-1", "old-handle"),
    ).rejects.toMatchObject<Partial<BuilderIdentityError>>({
      code: "HANDLE_TAKEN",
    });
  });

  it("enforces the rolling handle limit before any write", async () => {
    queue(
      document(true, { handle: "old-handle" }),
      document(false),
      query(),
      query([], 3),
      document(true, { uid: "builder-1" }),
    );

    await expect(
      changeBuilderHandle("builder-1", "new-handle"),
    ).rejects.toMatchObject<Partial<BuilderIdentityError>>({
      code: "HANDLE_RATE_LIMITED",
    });
    expect(tx.set).not.toHaveBeenCalled();
    expect(tx.update).not.toHaveBeenCalled();
  });
});
