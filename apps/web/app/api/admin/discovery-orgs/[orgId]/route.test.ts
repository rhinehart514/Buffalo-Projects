import { afterEach, describe, expect, it, vi } from "vitest";

import { adminAuth } from "@/services/firebaseAdmin";
import * as discoveryService from "@/discovery/discoveryOrgAdminService";

import { PATCH } from "./route";

const context = { params: Promise.resolve({ orgId: "org-1" }) };
const url = "https://buffaloprojects.com/api/admin/discovery-orgs/org-1";

function admin() {
  Object.defineProperty(adminAuth, "verifyIdToken", {
    configurable: true,
    value: vi.fn().mockResolvedValue({ uid: "admin-1", admin: true }),
  });
}

function request(body: string, authorized = true) {
  return new Request(url, {
    method: "PATCH",
    headers: authorized ? { Authorization: "Bearer token" } : {},
    body,
  });
}

afterEach(() => {
  vi.restoreAllMocks();
  Reflect.deleteProperty(adminAuth, "verifyIdToken");
});

describe("PATCH /api/admin/discovery-orgs/[orgId]", () => {
  it("rejects missing credentials before applying updates", async () => {
    const update = vi.spyOn(discoveryService, "updateDiscoveryOrg");
    const response = await PATCH(request('{"verified":true}', false), context);
    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({ error: "Unauthorized" });
    expect(update).not.toHaveBeenCalled();
  });

  it("validates a nonempty, bounded update", async () => {
    admin();
    const update = vi.spyOn(discoveryService, "updateDiscoveryOrg");
    for (const body of [
      "{}",
      '{"queryLimit":0}',
      '{"verified":true,"extra":1}',
    ]) {
      const response = await PATCH(request(body), context);
      expect(response.status).toBe(400);
      await expect(response.json()).resolves.toEqual({
        error: "Invalid update",
      });
    }
    expect(update).not.toHaveBeenCalled();
  });

  it("passes a validated patch to the service and returns its admin projection", async () => {
    admin();
    const org = {
      id: "org-1",
      name: "Acme",
      type: "recruiter",
      domain: "acme.example",
      verified: true,
      mcpEnabled: false,
      queryCount: 0,
      queryLimit: 100,
      queryWindowDays: 30,
      queryWindowStartedAt: "2026-09-01T00:00:00.000Z",
      apiKeyPrefix: "bd_live_example…",
    };
    const update = vi
      .spyOn(discoveryService, "updateDiscoveryOrg")
      .mockResolvedValue(org);
    const response = await PATCH(
      request('{"verified":true,"resetQuota":true}'),
      context,
    );
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ org });
    expect(update).toHaveBeenCalledWith("org-1", {
      verified: true,
      resetQuota: true,
    });
  });

  it("returns 404 when the organization does not exist", async () => {
    admin();
    vi.spyOn(discoveryService, "updateDiscoveryOrg").mockResolvedValue(null);
    const response = await PATCH(request('{"mcpEnabled":false}'), context);
    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({
      error: "Organization not found",
    });
  });
});
