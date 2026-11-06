import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  reserveDiscoveryOrgQuery,
  type DiscoveryOrg,
} from "@/discovery/discoveryOrgService";
import { adminDb } from "@/services/firebaseAdmin";
import { createFirestoreFixture } from "@/test/firestoreFixture";

const now = new Date("2026-09-01T00:00:00.000Z");
let fixture: ReturnType<typeof createFirestoreFixture>;

function seedOrg(patch: Partial<DiscoveryOrg> = {}) {
  fixture.seed("orgs/org-1", {
    queryCount: 0,
    queryLimit: 1,
    verified: true,
    mcpEnabled: true,
    type: "accelerator",
    queryWindowStartedAt: now,
    queryWindowDays: 30,
    ...patch,
  });
}

beforeEach(() => {
  fixture = createFirestoreFixture();
  for (const method of ["collection", "runTransaction"] as const) {
    Object.defineProperty(adminDb, method, {
      configurable: true,
      value: fixture.db[method],
    });
  }
});
afterEach(() => {
  Reflect.deleteProperty(adminDb, "collection");
  Reflect.deleteProperty(adminDb, "runTransaction");
});

describe("Discovery organization query quota", () => {
  it("starts a fresh quota window after the configured period", async () => {
    seedOrg({
      queryCount: 1,
      queryWindowStartedAt: new Date("2026-08-01T00:00:00.000Z"),
    });
    await expect(reserveDiscoveryOrgQuery("org-1", { now })).resolves.toEqual({
      ok: true,
    });
    expect(fixture.values.get("orgs/org-1")).toMatchObject({
      queryCount: 1,
      queryWindowStartedAt: now,
    });
  });

  it("consumes the final slot without incrementing a rejected reservation", async () => {
    seedOrg();
    await expect(reserveDiscoveryOrgQuery("org-1", { now })).resolves.toEqual({
      ok: true,
    });
    await expect(reserveDiscoveryOrgQuery("org-1", { now })).resolves.toEqual({
      ok: false,
      reason: "quota-exceeded",
    });
    expect(fixture.values.get("orgs/org-1")?.["queryCount"]).toBe(1);
  });

  it.each([{ verified: false }, { mcpEnabled: false }])(
    "does not reserve quota for an inactive organization: %j",
    async (patch) => {
      seedOrg(patch);
      await expect(reserveDiscoveryOrgQuery("org-1", { now })).resolves.toEqual(
        { ok: false, reason: "unavailable" },
      );
      expect(fixture.values.get("orgs/org-1")?.["queryCount"]).toBe(0);
    },
  );

  it("does not create a quota record for an absent organization", async () => {
    await expect(reserveDiscoveryOrgQuery("missing", { now })).resolves.toEqual(
      { ok: false, reason: "unavailable" },
    );
    expect(fixture.values.size).toBe(0);
  });
});
