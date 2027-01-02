// @vitest-environment node
import type { SourceKind } from "@buffalo/schema";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ownerPage, projectPage } from "./fixtures";

const auth = vi.hoisted(() => ({ verifyBuilderSubject: vi.fn() }));
// oxlint-disable-next-line anti-slop/no-module-mocking -- ID token verification calls Firebase Auth
vi.mock("@/builders/requestAuth", () => auth);
// oxlint-disable-next-line anti-slop/no-module-mocking -- the builder write goes to Firestore; the fake records it
vi.mock("@/services/firebaseAdmin", () => ({ adminDb: db }));
const read = vi.hoisted(() => ({
  readBuilderPage: vi.fn(),
  readProjectPage: vi.fn(),
  // Same shape as the real one: the builder document, holding `contact`.
  readContact: vi.fn(
    ({ contact }: { contact: { kind: string; url: string } }) =>
      contact.kind === "email"
        ? { kind: "email", url: `mailto:${contact.url}` }
        : contact.url.startsWith("https://")
          ? contact
          : null,
  ),
}));
// oxlint-disable-next-line anti-slop/no-module-mocking -- page reads query Firestore; the store's own reads are tested against the emulator
vi.mock("@/projectRecord/publicRead", () => read);
const claim = vi.hoisted(() => ({
  addRepoProject: vi.fn(),
  addAddressProject: vi.fn(async () => ({ projectId: "p1" })),
  attachAddress: vi.fn(async () => ({
    kind: "repo",
    label: "ada/truckmap",
    confirm: null,
    line: null,
  })),
  listRepoCandidates: vi.fn(),
}));
// oxlint-disable-next-line anti-slop/no-module-mocking -- adding a repository reads GitHub over the network
vi.mock("@/projectRecord/read/claim", () => claim);
interface StoredSource {
  readonly id: string;
  readonly kind: SourceKind;
  readonly key: string;
  readonly label: string;
  readonly url: string | null;
  readonly countsPublicly: boolean;
}
interface BuilderWrite {
  readonly contact: { readonly kind: string; readonly url: string } | null;
}
const stored = vi.hoisted(() => ({
  sources: [] as { data: () => StoredSource }[],
  builderWrites: [] as BuilderWrite[],
}));
const db = vi.hoisted(() => ({
  collection: () => ({
    doc: () => ({
      set: async (value: BuilderWrite) => void stored.builderWrites.push(value),
    }),
  }),
}));
const store = vi.hoisted(() => ({
  loadProject: vi.fn(async () => ({ name: "Oat soap", line: "For dry hands" })),
  updateProject: vi.fn(async () => ({ visibility: "public" })),
  detachSource: vi.fn(async () => undefined),
  attachSource: vi.fn(async () => undefined),
  personGrant: (uid: string) => ({ actor: { kind: "person", id: uid } }),
  projectRef: () => ({
    collection: () => ({ get: async () => ({ docs: stored.sources }) }),
  }),
  RECORD_COLLECTIONS: { sources: "sources" },
}));
// oxlint-disable-next-line anti-slop/no-module-mocking -- record writes run Firestore transactions; tests/projectRecord covers them on the emulator
vi.mock("@/projectRecord/store", () => store);

const actions = await import("../ownerActions");
const TOKEN = "a-firebase-id-token-for-ada";
const ada = {
  uid: "uid-ada",
  email: "ada@example.org",
  emailVerified: true,
  isAdmin: false,
};

beforeEach(() => {
  vi.clearAllMocks();
  stored.builderWrites.length = 0;
  auth.verifyBuilderSubject.mockResolvedValue(ada);
});

describe("owner actions", () => {
  it("give each person a budget of pastes and attaches an hour, since each reads pages elsewhere", async () => {
    auth.verifyBuilderSubject.mockResolvedValue({ ...ada, uid: "uid-paster" });
    for (let paste = 0; paste < 20; paste += 1) {
      expect(
        await actions.addRepository(TOKEN, `https://ada${paste}.example`),
      ).toMatchObject({ ok: true });
    }
    for (let attach = 0; attach < 10; attach += 1) {
      expect(
        await actions.attachToProject(TOKEN, "truckmap", "ada/truckmap"),
      ).toMatchObject({ ok: true });
    }
    const over = await actions.attachToProject(TOKEN, "truckmap", "ada/x");
    expect(over).toEqual({
      ok: false,
      error: expect.stringMatching(
        /^That’s a lot of links in an hour\. Try again in \d+ minutes?\.$/u,
      ),
    });
    expect(await actions.addRepository(TOKEN, "ada/y")).toMatchObject({
      ok: false,
    });
    expect(claim.addAddressProject).toHaveBeenCalledTimes(20);
    expect(claim.attachAddress).toHaveBeenCalledTimes(10);
    // Someone else's budget is their own.
    auth.verifyBuilderSubject.mockResolvedValue(ada);
    expect(await actions.addRepository(TOKEN, "ada/z")).toMatchObject({
      ok: true,
    });
  });

  it("do nothing for someone signed out", async () => {
    auth.verifyBuilderSubject.mockResolvedValue(null);
    expect(await actions.readOwnPage(TOKEN, "ada")).toMatchObject({
      ok: false,
    });
    expect(store.updateProject).not.toHaveBeenCalled();
    expect(read.readBuilderPage).not.toHaveBeenCalled();
  });

  it("read a page with everything on it only for its owner", async () => {
    read.readBuilderPage.mockResolvedValueOnce(ownerPage);
    expect(await actions.readOwnPage(TOKEN, "ada")).toEqual({
      ok: true,
      value: ownerPage,
    });
    expect(read.readBuilderPage).toHaveBeenCalledWith(db, "ada", "uid-ada");
    read.readBuilderPage.mockResolvedValueOnce({
      ...ownerPage,
      isOwner: false,
    });
    expect(await actions.readOwnPage(TOKEN, "bea")).toEqual({
      ok: true,
      value: null,
    });
    read.readProjectPage.mockResolvedValueOnce(projectPage(false));
    expect(await actions.readOwnProject(TOKEN, "bea", "truckmap")).toEqual({
      ok: true,
      value: null,
    });
    // Someone else's project you are on (12/15): its record opens for you.
    const teammate = {
      ...projectPage(true),
      isOwner: false,
      role: "contributor" as const,
    };
    read.readProjectPage.mockResolvedValueOnce(teammate);
    expect(await actions.readOwnProject(TOKEN, "bea", "truckmap")).toEqual({
      ok: true,
      value: teammate,
    });
  });

  it("unlink a source and hand back what puts it back", async () => {
    stored.sources = [
      {
        data: () => ({
          id: "s1",
          kind: "repo",
          key: "repo:github.com/ada/truckmap",
          label: "ada/truckmap",
          url: "https://github.com/ada/truckmap",
          countsPublicly: true,
        }),
      },
    ];
    const result = await actions.unlinkSource(TOKEN, "truckmap", {
      kind: "repo",
      label: "ada/truckmap",
      url: "https://github.com/ada/truckmap",
    });
    expect(result).toEqual({
      ok: true,
      value: {
        kind: "repo",
        ref: "https://github.com/ada/truckmap",
        label: "ada/truckmap",
        countsPublicly: true,
      },
    });
    expect(store.detachSource).toHaveBeenCalledWith(
      db,
      { actor: { kind: "person", id: "uid-ada" } },
      "truckmap",
      "s1",
      expect.any(Date),
    );
    if (result.ok) {
      await actions.relinkSource(TOKEN, "truckmap", result.value);
    }
    expect(store.attachSource).toHaveBeenCalledWith(
      db,
      { actor: { kind: "person", id: "uid-ada" } },
      "truckmap",
      result.ok ? result.value : null,
      expect.any(Date),
    );
  });
});

describe("a change over what the page showed", () => {
  it("sends what was seen, and comes back with what stands instead", async () => {
    const { RecordRuleBroken } = await import("@/projectRecord/core");
    store.updateProject.mockRejectedValue(
      new RecordRuleBroken("conflict", "x"),
    );
    expect(
      await actions.renameProject(TOKEN, "p1", "Suds", "Soap"),
    ).toMatchObject({ ok: false, conflict: { now: "Oat soap" } });
    expect(
      await actions.setProjectWords(TOKEN, "p1", "Bars", "Soap bars"),
    ).toMatchObject({ ok: false, conflict: { now: "For dry hands" } });
    expect(
      await actions.setBackBurner(TOKEN, "p1", true, "active"),
    ).toMatchObject({ ok: false, conflict: { now: null } });
    expect(
      (store.updateProject.mock.calls as unknown[][]).map((call) => call[3]),
    ).toEqual([
      { seen: { name: "Soap" }, name: "Suds" },
      { seen: { line: "Soap bars" }, line: "Bars" },
      { seen: { status: "active" }, status: "paused" },
    ]);
    store.updateProject.mockResolvedValue({ visibility: "public" });
  });
});
