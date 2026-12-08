// @vitest-environment node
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
  listRepoCandidates: vi.fn(),
}));
// oxlint-disable-next-line anti-slop/no-module-mocking -- adding a repository reads GitHub over the network
vi.mock("@/projectRecord/read/claim", () => claim);
interface StoredSource {
  readonly id: string;
  readonly kind: "repo" | "site";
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
  loadProject: vi.fn(async () => ({ revision: 7 })),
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
  it("do nothing for someone signed out", async () => {
    auth.verifyBuilderSubject.mockResolvedValue(null);
    expect(await actions.setProjectPublic(TOKEN, "truckmap", true)).toEqual({
      ok: false,
      error: "Sign in again to change your page.",
    });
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
  });

  it("flip a project public or private as the signed-in person, at its current revision", async () => {
    expect(await actions.setProjectPublic(TOKEN, "truckmap", true)).toEqual({
      ok: true,
      value: { visibility: "public" },
    });
    expect(store.updateProject).toHaveBeenCalledWith(
      db,
      { actor: { kind: "person", id: "uid-ada" } },
      "truckmap",
      { expectedRevision: 7, visibility: "public" },
      expect.any(Date),
    );
  });

  it("say the store's refusal when someone else's project is flipped", async () => {
    const { RecordRuleBroken } = await import("@/projectRecord/core");
    store.updateProject.mockRejectedValueOnce(
      new RecordRuleBroken("forbidden", "Not yours to publish"),
    );
    expect(await actions.setProjectPublic(TOKEN, "theirs", true)).toEqual({
      ok: false,
      error: "Not yours to publish",
    });
  });

  it("show the account's own verified email, never one typed in", async () => {
    expect(await actions.setContact(TOKEN, { kind: "email" })).toEqual({
      ok: true,
      value: { kind: "email", url: "mailto:ada@example.org" },
    });
    auth.verifyBuilderSubject.mockResolvedValue({
      ...ada,
      emailVerified: false,
    });
    expect(await actions.setContact(TOKEN, { kind: "email" })).toMatchObject({
      ok: false,
    });
    expect(stored.builderWrites).toEqual([
      { contact: { kind: "email", url: "mailto:ada@example.org" } },
    ]);
  });

  it("withdraw a contact entirely", async () => {
    expect(await actions.setContact(TOKEN, { kind: "none" })).toEqual({
      ok: true,
      value: null,
    });
    expect(stored.builderWrites).toEqual([{ contact: null }]);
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
