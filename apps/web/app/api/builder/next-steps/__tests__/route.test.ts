import { beforeEach, expect, it, vi } from "vitest";
import { z } from "zod";

const mocks = vi.hoisted(() => {
  const ref = { delete: vi.fn(), set: vi.fn(), get: vi.fn() };
  const transaction = { get: vi.fn(), set: vi.fn(), update: vi.fn() };
  return {
    verifyBuilderSubject: vi.fn(),
    projection: vi.fn(),
    page: vi.fn(),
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
import type { AroundItem } from "@/listings/item";
import * as listings from "@/listings/resolve";
import * as publicMap from "@/search/publicMapRead";
beforeEach(() => {
  vi.spyOn(listings, "resolveListing").mockImplementation(async (paths) => {
    const pages = new Map<string, AroundItem>();
    for (const path of paths) {
      const page = mocks.page(path);
      if (page) {
        pages.set(path, page);
      }
    }
    return pages;
  });
  vi.spyOn(publicMap, "getPublicMapObjectInspector").mockImplementation(
    mocks.projection,
  );
  vi.spyOn(publicMap, "getPublicMapObjectInspectors").mockImplementation(
    async (ids: readonly string[]) =>
      new Map(
        await Promise.all(
          ids.map(async (id) => [id, await mocks.projection(id)] as const),
        ),
      ),
  );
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
  mocks.ref.get.mockResolvedValue({ exists: false });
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
    expect.objectContaining({ title: "Public title" }),
  );
  mocks.transaction.set.mockClear();
  mocks.transaction.get.mockResolvedValue({ exists: true });
  await PUT(req({ action: "save", id: "event:one" }));
  expect(mocks.transaction.set).not.toHaveBeenCalled();
});
it("imports guest saves idempotently without overwriting a save already there", async () => {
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
    .mockResolvedValueOnce({
      exists: true,
      data: () => ({ id: "event:existing" }),
    })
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
    expect.objectContaining({ id: "event:new" }),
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
it("remembers an event's when and where at save time, to compare later", async () => {
  mocks.projection.mockResolvedValue({
    data: {
      item: {
        id: "event:one",
        kind: "event",
        title: "Public title",
        organization: "Host",
        summary: "Public description",
        locationLabel: "Silo City",
        facts: ["Fri, Dec 18, 6 PM", "Silo City"],
      },
    },
  });
  await PUT(req({ action: "save", id: "event:one" }));
  expect(mocks.transaction.set).toHaveBeenCalledWith(
    mocks.ref,
    expect.objectContaining({
      watched: { kind: "event", when: "Fri, Dec 18, 6 PM", venue: "Silo City" },
    }),
  );
});
const restored = {
  id: "event:one",
  kind: "event",
  title: "Public title",
  organization: "Host",
  summary: "Public description",
  location: "Silo City",
  facts: [],
  href: "/events?item=event%3Aone",
  savedAt: "2026-12-01T00:00:00.000Z",
  watched: { kind: "event", when: "Fri, Dec 18, 6 PM", venue: "Silo City" },
};
// The release before this one lists no save without these two.
const stored = { ...restored, projectId: null, note: "" };
it("undoes a remove under the viewer's own account, keeping when it was saved", async () => {
  expect((await PUT(req({ action: "restore", item: restored }))).status).toBe(
    200,
  );
  expect(mocks.doc).toHaveBeenCalledWith("viewer");
  expect(mocks.transaction.set).toHaveBeenCalledWith(mocks.ref, stored);
  // Saved again in between: the newer save stays.
  mocks.transaction.set.mockClear();
  mocks.transaction.get.mockResolvedValue({ exists: true });
  await PUT(req({ action: "restore", item: restored }));
  expect(mocks.transaction.set).not.toHaveBeenCalled();
});
it("reads and puts back a save from when it held a project and a note, without them", async () => {
  const older = { ...restored, projectId: "theirs", note: "bring a friend" };
  expect((await PUT(req({ action: "restore", item: older }))).status).toBe(200);
  expect(mocks.transaction.set).toHaveBeenCalledWith(mocks.ref, stored);
});
it("refuses an undo that is unsigned", async () => {
  mocks.verifyBuilderSubject.mockResolvedValue(null);
  expect((await PUT(req({ action: "restore", item: restored }))).status).toBe(
    401,
  );
  expect(mocks.transaction.set).not.toHaveBeenCalled();
});
it("reads what changed since each save, and nothing for saves that remembered nothing", async () => {
  const docs = [
    { id: "event:one", data: () => restored },
    {
      id: "event:old",
      data: () => ({ ...restored, id: "event:old", watched: undefined }),
    },
  ];
  mocks.collection.mockImplementation((name: string) =>
    name === "savedOpportunities"
      ? { orderBy: () => ({ get: async () => ({ docs }) }) }
      : { doc: mocks.doc },
  );
  mocks.doc.mockImplementation((id: string) =>
    id === "viewer"
      ? { collection: mocks.collection }
      : { get: async () => ({ exists: false }) },
  );
  mocks.projection.mockImplementation(async (id: string) => ({
    data: {
      item: {
        id,
        kind: "event",
        title: "Public title",
        organization: "Host",
        summary: "Public description",
        locationLabel: "Canalside",
        facts: ["Sat, Dec 19, 7 PM", "Canalside"],
      },
    },
  }));
  const response = await GET(new Request("http://localhost"));
  const body = z
    .object({
      items: z.array(
        z.object({ id: z.string(), changed: z.array(z.string()) }),
      ),
    })
    .parse(await response.json());
  expect(body.items.map(({ id, changed }) => ({ id, changed }))).toEqual([
    { id: "event:one", changed: ["new time", "new place"] },
    { id: "event:old", changed: [] },
  ]);
});
const role = {
  path: "/jobs/hodgson-russ-paralegal-1abc",
  kind: "job",
  title: "Paralegal",
  organization: "Hodgson Russ",
  date: "2027-01-31",
  detail: "$24/hr",
};
it("saves one job by its page, without asking the map for it", async () => {
  mocks.page.mockReturnValue(role);
  const id = "job:hodgson-russ-paralegal-1abc";
  expect((await PUT(req({ action: "save", id }))).status).toBe(200);
  expect(mocks.projection).not.toHaveBeenCalled();
  expect(mocks.transaction.set).toHaveBeenCalledWith(
    mocks.ref,
    expect.objectContaining({
      id,
      kind: "job",
      title: "Paralegal",
      href: role.path,
      date: "2027-01-31",
      watched: { kind: "opening", date: "2027-01-31", detail: "$24/hr" },
      projectId: null,
      note: "",
    }),
  );
});
it("still lists a saved job after its source took it down", async () => {
  mocks.page.mockReturnValue(null);
  const { path, ...facts } = role;
  const kept = {
    ...facts,
    id: "job:hodgson-russ-paralegal-1abc",
    summary: "",
    location: "",
    facts: [],
    href: path,
    savedAt: "2026-12-01T00:00:00.000Z",
  };
  mocks.collection.mockImplementation((name: string) =>
    name === "savedOpportunities"
      ? {
          orderBy: () => ({
            get: async () => ({ docs: [{ id: kept.id, data: () => kept }] }),
          }),
        }
      : { doc: mocks.doc },
  );
  const response = await GET(new Request("http://localhost"));
  expect(await response.json()).toMatchObject({
    items: [{ title: "Paralegal", now: null, changed: [] }],
  });
});
