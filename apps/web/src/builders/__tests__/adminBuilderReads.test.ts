import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { getBuilderIfReadable, listBuildersForAdmin } from "../service";

import { adminDb } from "@/services/firebaseAdmin";

interface StoredBuilder {
  readonly name: string | number;
  readonly handle?: string;
}

// One well-formed Builder and one whose stored `name` is the wrong type, the
// shape that once made the admin Users, Access and Vouches lists fail whole.
const documents = new Map<string, StoredBuilder>();

function fakeCollection() {
  return {
    get: async () => ({
      docs: [...documents].map(([id, data]) => ({ id, data: () => data })),
    }),
    doc: (id: string) => ({
      get: async () => ({
        id,
        exists: documents.has(id),
        data: () => documents.get(id),
      }),
    }),
  };
}

beforeEach(() => {
  documents.clear();
  documents.set("good", { name: "Good Builder", handle: "good" });
  documents.set("malformed", { name: 42 });
  Object.defineProperty(adminDb, "collection", {
    configurable: true,
    value: fakeCollection,
  });
});

afterEach(() => {
  Reflect.deleteProperty(adminDb, "collection");
});

describe("listBuildersForAdmin", () => {
  it("skips a malformed document, returns the rest and counts what it skipped", async () => {
    const { builders, skipped } = await listBuildersForAdmin();

    expect(builders.map((builder) => builder.uid)).toEqual(["good"]);
    expect(skipped).toBe(1);
  });

  it("counts nothing when every document reads", async () => {
    documents.delete("malformed");

    await expect(listBuildersForAdmin()).resolves.toMatchObject({
      skipped: 0,
    });
  });
});

describe("getBuilderIfReadable", () => {
  it("tells a malformed Builder apart from a missing one", async () => {
    await expect(getBuilderIfReadable("good")).resolves.toMatchObject({
      uid: "good",
    });
    await expect(getBuilderIfReadable("malformed")).resolves.toBe("unreadable");
    await expect(getBuilderIfReadable("gone")).resolves.toBeNull();
  });
});
