import { beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const ref = { delete: vi.fn(), set: vi.fn(), get: vi.fn() };
  const transaction = { get: vi.fn(), set: vi.fn(), update: vi.fn() };
  return {
    verifyBuilderSubject: vi.fn(),
    resolveProject: vi.fn(),
    projection: vi.fn(),
    ref,
    transaction,
    collection: vi.fn(),
    doc: vi.fn(),
    runTransaction: vi.fn(),
  };
});
vi.mock("@/builders/requestAuth", () => ({
  verifyBuilderSubject: mocks.verifyBuilderSubject,
}));
vi.mock("@/projects/repository", () => ({
  resolveReadableProject: mocks.resolveProject,
}));
vi.mock("@/composition/publicMap", () => ({
  getPublicMapObjectInspectorWithPublishedSpaces: mocks.projection,
  getPublicMapObjectInspectorsWithPublishedSpaces: async (
    ids: readonly string[],
  ) =>
    new Map(
      await Promise.all(
        ids.map(async (id) => [id, await mocks.projection(id)] as const),
      ),
    ),
}));
vi.mock("@/services/firebaseAdmin", () => ({
  adminDb: {
    collection: mocks.collection,
    runTransaction: mocks.runTransaction,
  },
}));
const { GET, PUT } = await import("../route");
const req = (body: unknown) =>
  new Request("http://localhost/api/builder/next-steps", {
    method: "PUT",
    body: JSON.stringify(body),
  });
beforeEach(() => {
  vi.clearAllMocks();
  mocks.verifyBuilderSubject.mockResolvedValue({ uid: "viewer" });
  mocks.collection.mockReturnValue({ doc: mocks.doc });
  mocks.doc.mockImplementation((id: string) =>
    id === "viewer" ? { collection: mocks.collection } : mocks.ref,
  );
  mocks.runTransaction.mockImplementation(
    (fn: (tx: typeof mocks.transaction) => unknown) => fn(mocks.transaction),
  );
  mocks.transaction.get.mockResolvedValue({ exists: false });
  mocks.resolveProject.mockResolvedValue(null);
  mocks.projection.mockResolvedValue({
    data: {
      item: {
        id: "event:one",
        kind: "event",
        title: "Public title",
        organization: "Host",
        summary: "Public description",
        locationLabel: "Buffalo",
        facts: [],
      },
    },
  });
});
it("rejects unsigned reads and writes before touching persistence", async () => {
  mocks.verifyBuilderSubject.mockResolvedValue(null);
  expect((await GET(new Request("http://localhost"))).status).toBe(401);
  expect((await PUT(req({ action: "save", id: "event:one" }))).status).toBe(
    401,
  );
  expect(
    (await PUT(req({ action: "import-saves", ids: ["event:one"] }))).status,
  ).toBe(401);
  expect(mocks.collection).not.toHaveBeenCalled();
  expect(mocks.projection).not.toHaveBeenCalled();
});
it("rejects links to inaccessible or encrypted projects", async () => {
  expect(
    (
      await PUT(
        req({
          action: "context",
          id: "event:one",
          projectId: "other-project",
          note: "private",
        }),
      )
    ).status,
  ).toBe(404);
  mocks.resolveProject.mockResolvedValue({ project: { privacy: "encrypted" } });
  expect(
    (
      await PUT(
        req({ action: "intention", projectId: "vault", text: "Find work" }),
      )
    ).status,
  ).toBe(404);
  expect(mocks.collection).not.toHaveBeenCalled();
});
it("saves canonical public facts under the authenticated account and is idempotent", async () => {
  expect(
    (
      await PUT(
        req({
          action: "save",
          id: "event:one",
          title: "Forged title",
          uid: "other",
        }),
      )
    ).status,
  ).toBe(200);
  expect(mocks.doc).toHaveBeenCalledWith("viewer");
  expect(mocks.transaction.set).toHaveBeenCalledWith(
    mocks.ref,
    expect.objectContaining({
      title: "Public title",
      projectId: null,
      note: "",
    }),
  );
  mocks.transaction.set.mockClear();
  mocks.transaction.get.mockResolvedValue({ exists: true });
  await PUT(req({ action: "save", id: "event:one" }));
  expect(mocks.transaction.set).not.toHaveBeenCalled();
});
it("imports guest saves idempotently without overwriting account context", async () => {
  mocks.projection.mockImplementation(async (id: string) =>
    Promise.resolve(
      id === "event:gone"
        ? null
        : {
            data: {
              item: {
                id,
                kind: "event",
                title: `Title ${id}`,
                organization: "Host",
                summary: "Summary",
                locationLabel: "Buffalo",
                facts: [],
              },
            },
          },
    ),
  );
  mocks.transaction.get
    .mockResolvedValueOnce({ exists: true, data: () => ({ note: "Keep me" }) })
    .mockResolvedValueOnce({ exists: false })
    .mockResolvedValueOnce({ exists: false });

  const response = await PUT(
    req({
      action: "import-saves",
      ids: ["event:existing", "event:new", "event:gone"],
    }),
  );

  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({
    imported: ["event:new"],
    alreadySaved: ["event:existing"],
    unavailable: ["event:gone"],
  });
  expect(mocks.transaction.set).toHaveBeenCalledTimes(1);
  expect(mocks.transaction.set).toHaveBeenCalledWith(
    mocks.ref,
    expect.objectContaining({ id: "event:new", note: "", projectId: null }),
  );
});

it("rejects duplicate or oversized save imports", async () => {
  expect(
    (
      await PUT(
        req({ action: "import-saves", ids: ["event:one", "event:one"] }),
      )
    ).status,
  ).toBe(400);
  expect(
    (
      await PUT(
        req({
          action: "import-saves",
          ids: Array.from({ length: 101 }, (_, index) => `event:${index}`),
        }),
      )
    ).status,
  ).toBe(400);
  expect(mocks.projection).not.toHaveBeenCalled();
});
it("validates private note size and does not recreate a concurrently removed item", async () => {
  expect(
    (
      await PUT(
        req({
          action: "context",
          id: "event:one",
          projectId: null,
          note: "x".repeat(4001),
        }),
      )
    ).status,
  ).toBe(400);
  expect(
    (
      await PUT(
        req({
          action: "context",
          id: "event:one",
          projectId: null,
          note: "Keep this private",
        }),
      )
    ).status,
  ).toBe(404);
  expect(mocks.transaction.update).not.toHaveBeenCalled();
});
