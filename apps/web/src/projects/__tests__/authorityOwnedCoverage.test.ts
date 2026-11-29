import { describe, expect, it } from "vitest";
import { z } from "zod";

import {
  currentPublicProject,
  currentPublicProjects,
  requireProjectAccess,
} from "../authority";
import { createOwnedStore, createPublishedStore } from "../ownedRecords";
import { createFirestoreFixture } from "@/test/firestoreFixture";

const reference = { ownerId: "owner", projectId: "app" };
const project = {
  title: "App",
  privacy: "public",
  coOwnerIds: ["co"],
  collaboratorIds: ["reader"],
};
const path = "builders/owner/projects/app";
const schema = z.object({
  id: z.string(),
  ownerId: z.string(),
  revision: z.number(),
  createdAt: z.string(),
  publication: z.enum(["draft", "published", "withdrawn"]),
});
const record = {
  id: "record",
  ownerId: "owner",
  revision: 1,
  createdAt: "2026-11-01",
  publication: "published" as const,
};

function setup() {
  const fixture = createFirestoreFixture();
  fixture.seed("builders/owner", { status: "active", privacy: "public" });
  fixture.seed(path, project);
  return fixture;
}

describe("current project authority", () => {
  it("grants only the explicit relationship's permitted access inside a transaction", async () => {
    const fixture = setup();
    const access = (actor: string, mode: "owner" | "edit" | "read" = "owner") =>
      fixture.db.runTransaction((tx) =>
        requireProjectAccess(tx, reference, actor, mode, fixture.db),
      );
    expect(await access("owner")).toMatchObject(project);
    expect(await access("co", "edit")).toMatchObject(project);
    expect(await access("reader", "read")).toMatchObject(project);
    for (const [actor, mode] of [
      ["stranger", "read"],
      ["co", "owner"],
      ["reader", "edit"],
    ] as const) {
      await expect(access(actor, mode)).rejects.toThrow(
        "Project access is required",
      );
    }
    fixture.seed(path, { privacy: "public" });
    await expect(access("owner")).rejects.toThrow("Project is unavailable");
    fixture.seed(path, project);
    fixture.seed("builders/owner", { status: "suspended" });
    await expect(access("owner")).rejects.toThrow("Project is unavailable");
  });

  it("reads a Project only while it is public, on single and batched reads", async () => {
    const fixture = setup();
    const read = () => currentPublicProject(reference, fixture.db);
    expect(await read()).toMatchObject({ title: "App", privacy: "public" });
    expect(await currentPublicProjects([], fixture.db)).toEqual([]);
    const missing = { ownerId: "missing", projectId: "app" };
    expect(
      await currentPublicProjects([reference, missing], fixture.db),
    ).toEqual([expect.objectContaining({ title: "App" }), null]);
    fixture.seed(path, { ...project, privacy: "private" });
    expect(await read()).toBeNull();
    expect(
      await currentPublicProjects([reference, missing], fixture.db),
    ).toEqual([null, null]);
    fixture.seed(path, project);
    // Public means readable on the owner's own page: not a private profile,
    // and not a Project the owner took off it.
    fixture.seed("builders/owner", { status: "active", privacy: "private" });
    expect(await read()).toBeNull();
    fixture.seed("builders/owner", { status: "active", privacy: "public" });
    fixture.seed(path, { ...project, ownerPageHidden: ["owner"] });
    expect(await read()).toBeNull();
    expect(await currentPublicProjects([reference], fixture.db)).toEqual([
      null,
    ]);
    fixture.seed(path, project);
    fixture.seed("builders/owner", { disabled: true });
    expect(await read()).toBeNull();
    fixture.values.delete("builders/owner");
    expect(await read()).toBeNull();
    fixture.seed("builders/owner", {});
    fixture.seed(path, { title: 42 });
    expect(await read()).toBeNull();
    fixture.values.delete(path);
    expect(await read()).toBeNull();
  });
});

describe("owned record storage", () => {
  it("quarantines invalid documents and mismatched identities from reads", async () => {
    const fixture = setup();
    const store = createOwnedStore("records", schema, fixture.db);
    expect(await store.get("missing")).toBeNull();
    fixture.seed("records/record", record);
    fixture.seed("records/wrong-id", { ...record });
    fixture.seed("records/corrupt", { ownerId: "owner" });
    fixture.seed("records/other", { ...record, id: "other", ownerId: "other" });
    expect(await store.get("record")).toEqual(record);
    expect(await store.get("wrong-id")).toBeNull();
    expect(await store.get("corrupt")).toBeNull();
    expect(await store.listOwner("owner")).toEqual([record]);
  });

  it("creates and updates atomically and rejects stale revisions and strangers", async () => {
    const fixture = setup();
    const store = createOwnedStore("records", schema, fixture.db);
    expect(
      await store.mutate("record", "owner", 0, (current) => {
        expect(current).toBeNull();
        return record;
      }),
    ).toEqual(record);
    expect(
      await store.mutate("record", "owner", 1, (current) => ({
        ...record,
        revision: current!.revision + 1,
      })),
    ).toEqual({ ...record, revision: 2 });
    await expect(
      store.mutate("record", "owner", 1, () => record),
    ).rejects.toThrow("This record changed");
    fixture.seed("builders/stranger", {});
    await expect(
      store.mutate("record", "stranger", 2, () => record),
    ).rejects.toThrow("Record is unavailable");
    await expect(
      store.mutate("record", "missing", 2, () => record),
    ).rejects.toThrow("Account is unavailable");
    fixture.seed("builders/owner", { status: "deleting" });
    await expect(
      store.mutate("record", "owner", 2, () => record),
    ).rejects.toThrow("Account is unavailable");
    expect(fixture.values.get("records/record")).toEqual({
      ...record,
      revision: 2,
    });
  });

  it.each([
    { id: "different" },
    { ownerId: "stranger" },
    { revision: 8 },
    { createdAt: "rewritten" },
  ])("rolls back identity changes %j", async (change) => {
    const fixture = setup();
    fixture.seed("records/record", record);
    const store = createOwnedStore("records", schema, fixture.db);
    await expect(
      store.mutate("record", "owner", 1, () => ({
        ...record,
        revision: 2,
        ...change,
      })),
    ).rejects.toThrow("Record identity cannot change");
    expect(fixture.values.get("records/record")).toEqual(record);
  });

  it("lists only validated published records and emits a cursor when more remain", async () => {
    const fixture = setup();
    const store = createPublishedStore("records", schema, fixture.db);
    expect(await store.listPublished()).toEqual({
      records: [],
      nextCursor: null,
    });
    fixture.seed("records/draft", {
      ...record,
      id: "draft",
      publication: "draft",
    });
    fixture.seed("records/corrupt", { publication: "published" });
    for (let index = 0; index < 51; index++) {
      const id = `r${String(index).padStart(2, "0")}`;
      fixture.seed(`records/${id}`, { ...record, id });
    }
    const page = await store.listPublished();
    expect(page.records).toHaveLength(49);
    expect(page.records.every((item) => item.publication === "published")).toBe(
      true,
    );
    expect(page.nextCursor).toBe("r48");
  });
});
