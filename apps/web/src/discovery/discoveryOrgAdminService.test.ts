import type { DocumentData } from "firebase-admin/firestore";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { adminDb } from "@/services/firebaseAdmin";
import { hashDiscoveryApiKey } from "@/discovery/discoveryOrgService";

import {
  createDiscoveryOrg,
  listDiscoveryOrgsForAdmin,
  reissueDiscoveryOrgKey,
  updateDiscoveryOrg,
} from "@/discovery/discoveryOrgAdminService";

const records = new Map<string, DocumentData>();
const set = vi.fn(async (value: DocumentData) => {
  records.set("new-org", value);
});
const update = vi.fn(async (value: DocumentData) => {
  records.set("org-1", { ...records.get("org-1"), ...value });
});
const doc = vi.fn((id = "new-org") => ({
  id,
  get: async () => ({ exists: records.has(id), data: () => records.get(id) }),
  set,
  update,
}));
const collection = vi.fn(() => ({
  doc,
  get: async () => ({
    docs: [...records].map(([id, data]) => ({ id, data: () => data })),
  }),
}));

beforeEach(() => {
  records.clear();
  vi.clearAllMocks();
  Object.defineProperty(adminDb, "collection", {
    configurable: true,
    value: collection,
  });
});
afterEach(() => Reflect.deleteProperty(adminDb, "collection"));

describe("Discovery organization admin persistence", () => {
  it("lists safe records in name order and supplies legacy defaults", async () => {
    records.set("org-1", {
      name: "Zeta",
      type: "recruiter",
      apiKeyHash: "secret",
      queryLimit: 70,
    });
    records.set("org-2", {
      name: "Alpha",
      type: "invalid",
      queryWindowStartedAt: new Date("2026-09-01"),
    });
    const listed = await listDiscoveryOrgsForAdmin();
    expect(collection).toHaveBeenCalledWith("orgs");
    expect(listed.map((org) => org.name)).toEqual(["Alpha", "Zeta"]);
    expect(listed[0]).toMatchObject({
      type: "other",
      domain: null,
      verified: false,
      queryLimit: 100,
    });
    expect(listed[0]?.queryWindowStartedAt).toBe("2026-09-01T00:00:00.000Z");
    expect(JSON.stringify(listed)).not.toContain("secret");
  });

  it("creates an organization with a hashed one-time key", async () => {
    const created = await createDiscoveryOrg({
      name: "Acme",
      type: "recruiter",
      queryLimit: 50,
    });
    expect(created.org).toMatchObject({
      id: "new-org",
      verified: true,
      mcpEnabled: true,
      queryLimit: 50,
    });
    expect(created.apiKey).toMatch(/^bd_live_/);
    expect(records.get("new-org")?.["apiKeyHash"]).toBe(
      hashDiscoveryApiKey(created.apiKey),
    );
    expect(records.get("new-org")?.["apiKeyPrefix"]).toBe(
      created.org.apiKeyPrefix,
    );
    expect(JSON.stringify(created.org)).not.toContain(created.apiKey);
  });

  it("updates only requested policy fields and resets quota", async () => {
    records.set("org-1", {
      name: "Acme",
      type: "recruiter",
      queryCount: 9,
      queryLimit: 50,
    });
    const updated = await updateDiscoveryOrg("org-1", {
      verified: true,
      mcpEnabled: false,
      queryLimit: 100,
      resetQuota: true,
    });
    expect(updated).toMatchObject({
      id: "org-1",
      verified: true,
      mcpEnabled: false,
      queryLimit: 100,
      queryCount: 0,
    });
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        verified: true,
        mcpEnabled: false,
        queryLimit: 100,
        queryCount: 0,
      }),
    );
    await expect(
      updateDiscoveryOrg("missing", { verified: true }),
    ).resolves.toBeNull();
  });

  it("reissues a key without returning its hash and handles missing organizations", async () => {
    records.set("org-1", { name: "Acme", type: "recruiter" });
    const key = await reissueDiscoveryOrgKey("org-1");
    expect(key?.apiKey).toMatch(/^bd_live_/);
    expect(records.get("org-1")?.["apiKeyHash"]).toBe(
      hashDiscoveryApiKey(key!.apiKey),
    );
    expect(key).not.toHaveProperty("apiKeyHash");
    await expect(reissueDiscoveryOrgKey("missing")).resolves.toBeNull();
  });
});
