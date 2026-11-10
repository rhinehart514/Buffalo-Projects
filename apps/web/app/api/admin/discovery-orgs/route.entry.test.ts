import { afterAll, describe, expect, it, vi } from "vitest";

import * as adminService from "@/discovery/discoveryOrgAdminService";
import { adminAuth } from "@/services/firebaseAdmin";

const list = vi
  .spyOn(adminService, "listDiscoveryOrgsForAdmin")
  .mockResolvedValue([]);
const create = vi.spyOn(adminService, "createDiscoveryOrg").mockResolvedValue({
  org: {
    id: "org-1",
    name: "Acme",
    type: "recruiter",
    domain: null,
    verified: true,
    mcpEnabled: true,
    queryCount: 0,
    queryLimit: 100,
    queryWindowDays: 30,
    queryWindowStartedAt: null,
    apiKeyPrefix: "bd_live_example…",
  },
  apiKey: "bd_live_one_time_secret",
});
const { GET, POST } = await import("./route");

afterAll(() => {
  vi.restoreAllMocks();
  Reflect.deleteProperty(adminAuth, "verifyIdToken");
});

describe("direct /api/admin/discovery-orgs route exports", () => {
  it("enforces admin access and dispatches authorized GET and POST", async () => {
    const url = "https://buffaloprojects.com/api/admin/discovery-orgs";
    const anonymous = await GET(new Request(url));
    expect(anonymous.status).toBe(401);
    expect(list).not.toHaveBeenCalled();

    Object.defineProperty(adminAuth, "verifyIdToken", {
      configurable: true,
      value: vi.fn().mockResolvedValue({ uid: "admin-1", admin: true }),
    });
    const listed = await GET(
      new Request(url, { headers: { Authorization: "Bearer token" } }),
    );
    expect(listed.status).toBe(200);
    await expect(listed.json()).resolves.toEqual({ orgs: [] });
    expect(list).toHaveBeenCalledOnce();

    const created = await POST(
      new Request(url, {
        method: "POST",
        headers: { Authorization: "Bearer token" },
        body: JSON.stringify({ name: "Acme", type: "recruiter" }),
      }),
    );
    expect(created.status).toBe(201);
    await expect(created.json()).resolves.toMatchObject({
      apiKey: "bd_live_one_time_secret",
    });
    expect(create).toHaveBeenCalledWith({
      name: "Acme",
      type: "recruiter",
      queryLimit: 100,
    });
  });
});
