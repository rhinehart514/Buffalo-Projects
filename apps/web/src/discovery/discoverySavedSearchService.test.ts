import type { DocumentData } from "firebase-admin/firestore";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { adminDb } from "@/services/firebaseAdmin";

import {
  deleteDiscoverySavedSearch,
  listDiscoverySavedSearches,
  saveDiscoverySearch,
} from "@/discovery/discoverySavedSearchService";

const records = new Map<string, DocumentData>();
const set = vi.fn(async (value: DocumentData) => {
  records.set("new-search", value);
});
const remove = vi.fn(async () => {
  records.delete("saved-1");
});
const searchDoc = vi.fn((id = "new-search") => ({
  id,
  set,
  delete: remove,
  get: async () => ({ exists: records.has(id) }),
}));
const searches = {
  doc: searchDoc,
  get: async () => ({
    docs: [...records].map(([id, data]) => ({ id, data: () => data })),
  }),
};
const orgDoc = vi.fn(() => ({ collection: vi.fn(() => searches) }));
const collection = vi.fn(() => ({ doc: orgDoc }));

beforeEach(() => {
  records.clear();
  vi.clearAllMocks();
  Object.defineProperty(adminDb, "collection", {
    configurable: true,
    value: collection,
  });
});
afterEach(() => Reflect.deleteProperty(adminDb, "collection"));

describe("Discovery saved search persistence", () => {
  it("saves validated search fields under the organization", async () => {
    const filters = { skills: ["React"], minProjects: 2 };
    const saved = await saveDiscoverySearch("org-1", {
      name: "Frontend",
      filters,
    });
    expect(saved).toMatchObject({
      id: "new-search",
      name: "Frontend",
      filters,
    });
    expect(saved.createdAt).toMatch(/^\d{4}-/);
    expect(collection).toHaveBeenCalledWith("orgs");
    expect(orgDoc).toHaveBeenCalledWith("org-1");
    expect(set).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Frontend", filters }),
    );
  });

  it("lists in name order and normalizes invalid stored fields", async () => {
    records.set("saved-1", {
      name: "Zeta",
      filters: { skills: ["React"] },
      createdAt: new Date("2026-09-01"),
      updatedAt: null,
    });
    records.set("saved-2", {
      filters: { minProjects: -3 },
      createdAt: "invalid",
      updatedAt: new Date("2026-09-02"),
    });
    const listed = await listDiscoverySavedSearches("org-1");
    expect(listed.map((search) => search.name)).toEqual(["saved-2", "Zeta"]);
    expect(listed[0]).toMatchObject({
      filters: {},
      createdAt: null,
      updatedAt: "2026-09-02T00:00:00.000Z",
    });
    expect(listed[1]).toMatchObject({
      filters: { skills: ["React"] },
      createdAt: "2026-09-01T00:00:00.000Z",
      updatedAt: null,
    });
  });

  it("deletes an existing search and leaves a missing one untouched", async () => {
    records.set("saved-1", { name: "Frontend" });
    await expect(deleteDiscoverySavedSearch("org-1", "saved-1")).resolves.toBe(
      true,
    );
    expect(remove).toHaveBeenCalledOnce();
    await expect(deleteDiscoverySavedSearch("org-1", "missing")).resolves.toBe(
      false,
    );
    expect(remove).toHaveBeenCalledOnce();
  });
});
