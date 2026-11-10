import { afterEach, describe, expect, it, vi } from "vitest";

import { adminAuth } from "@/services/firebaseAdmin";
import * as discoveryService from "@/discovery/discoveryOrgAdminService";

import { POST } from "./route";

const context = { params: Promise.resolve({ orgId: "org-1" }) };
const url = "https://buffaloprojects.com/api/admin/discovery-orgs/org-1/key";

function admin() {
  Object.defineProperty(adminAuth, "verifyIdToken", {
    configurable: true,
    value: vi.fn().mockResolvedValue({ uid: "admin-1", admin: true }),
  });
}

function request(authorized = true) {
  return new Request(url, {
    method: "POST",
    headers: authorized ? { Authorization: "Bearer token" } : {},
  });
}

afterEach(() => {
  vi.restoreAllMocks();
  Reflect.deleteProperty(adminAuth, "verifyIdToken");
});

describe("POST /api/admin/discovery-orgs/[orgId]/key", () => {
  it("does not reissue keys for unauthenticated callers", async () => {
    const reissue = vi.spyOn(discoveryService, "reissueDiscoveryOrgKey");
    const response = await POST(request(false), context);
    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({ error: "Unauthorized" });
    expect(reissue).not.toHaveBeenCalled();
  });

  it("returns the new key only for an authorized request", async () => {
    admin();
    const key = { apiKey: "bd_live_new_secret", apiKeyPrefix: "bd_live_new…" };
    const reissue = vi
      .spyOn(discoveryService, "reissueDiscoveryOrgKey")
      .mockResolvedValue(key);
    const response = await POST(request(), context);
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual(key);
    expect(reissue).toHaveBeenCalledWith("org-1");
  });

  it("returns 404 when the organization does not exist", async () => {
    admin();
    vi.spyOn(discoveryService, "reissueDiscoveryOrgKey").mockResolvedValue(
      null,
    );
    const response = await POST(request(), context);
    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({
      error: "Organization not found",
    });
  });
});
