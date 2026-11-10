import { beforeEach, describe, expect, it, vi } from "vitest";

import { createDiscoveryOrgHandlers } from "./handler";
import type * as AdminService from "@/discovery/discoveryOrgAdminService";

const verifyAdmin = vi.fn<() => Promise<boolean>>();
const createDiscoveryOrg = vi.fn<typeof AdminService.createDiscoveryOrg>();
const listDiscoveryOrgsForAdmin =
  vi.fn<typeof AdminService.listDiscoveryOrgsForAdmin>();
const { GET, POST } = createDiscoveryOrgHandlers({
  isAdmin: verifyAdmin,
  create: createDiscoveryOrg,
  list: listDiscoveryOrgsForAdmin,
});

const request = (
  method: "GET" | "POST",
  body?: Parameters<typeof AdminService.createDiscoveryOrg>[0],
) =>
  new Request("https://example.com/api/admin/discovery-orgs", {
    method,
    headers: {
      Authorization: "Bearer admin-token",
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });

describe("/api/admin/discovery-orgs", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(verifyAdmin).mockResolvedValue(true);
  });

  it("lists only the admin-safe organization projection", async () => {
    vi.mocked(listDiscoveryOrgsForAdmin).mockResolvedValue([
      {
        id: "org-1",
        name: "Acme",
        type: "recruiter",
        domain: "acme.example",
        verified: true,
        mcpEnabled: true,
        queryCount: 7,
        queryLimit: 100,
        queryWindowDays: 30,
        queryWindowStartedAt: "2026-09-01T00:00:00.000Z",
        apiKeyPrefix: "bd_live_example…",
      },
    ]);

    const response = await GET(request("GET"));
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.orgs[0].apiKeyPrefix).toBe("bd_live_example…");
    expect(JSON.stringify(payload)).not.toContain("apiKeyHash");
  });

  it("returns a newly issued key exactly in the creation response", async () => {
    vi.mocked(createDiscoveryOrg).mockResolvedValue({
      org: {
        id: "org-1",
        name: "Acme",
        type: "recruiter",
        domain: "acme.example",
        verified: true,
        mcpEnabled: true,
        queryCount: 0,
        queryLimit: 100,
        queryWindowDays: 30,
        queryWindowStartedAt: "2026-09-11T00:00:00.000Z",
        apiKeyPrefix: "bd_live_example…",
      },
      apiKey: "bd_live_one_time_secret",
    });

    const response = await POST(
      request("POST", {
        name: "Acme",
        type: "recruiter",
        domain: "acme.example",
        queryLimit: 100,
      }),
    );
    const payload = await response.json();

    expect(response.status).toBe(201);
    expect(payload.apiKey).toBe("bd_live_one_time_secret");
    expect(createDiscoveryOrg).toHaveBeenCalledWith({
      name: "Acme",
      type: "recruiter",
      domain: "acme.example",
      queryLimit: 100,
    });
  });

  it("rejects non-admin requests", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(false);

    const response = await GET(request("GET"));

    expect(response.status).toBe(403);
    expect(listDiscoveryOrgsForAdmin).not.toHaveBeenCalled();
  });

  it("distinguishes anonymous and forbidden writes", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(false);
    const anonymous = await POST(
      new Request("https://example.com/api/admin/discovery-orgs", {
        method: "POST",
        body: JSON.stringify({ name: "Acme", type: "recruiter" }),
      }),
    );
    expect(anonymous.status).toBe(401);
    const forbidden = await POST(
      request("POST", { name: "Acme", type: "recruiter", queryLimit: 100 }),
    );
    expect(forbidden.status).toBe(403);
    expect(createDiscoveryOrg).not.toHaveBeenCalled();
  });

  it("rejects malformed fields and defaults the quota for a valid write", async () => {
    const invalid = await POST(
      new Request("https://example.com/api/admin/discovery-orgs", {
        method: "POST",
        headers: { Authorization: "Bearer admin-token" },
        body: JSON.stringify({ name: "A", type: "recruiter", queryLimit: 0 }),
      }),
    );
    expect(invalid.status).toBe(400);
    expect(createDiscoveryOrg).not.toHaveBeenCalled();

    vi.mocked(createDiscoveryOrg).mockResolvedValue({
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
    const valid = await POST(
      new Request("https://example.com/api/admin/discovery-orgs", {
        method: "POST",
        headers: { Authorization: "Bearer admin-token" },
        body: JSON.stringify({ name: "Acme", type: "recruiter" }),
      }),
    );
    expect(valid.status).toBe(201);
    expect(createDiscoveryOrg).toHaveBeenCalledWith({
      name: "Acme",
      type: "recruiter",
      queryLimit: 100,
    });
  });

  it("returns controlled errors when list or create fails", async () => {
    vi.mocked(listDiscoveryOrgsForAdmin).mockRejectedValue(
      new Error("database offline"),
    );
    const listed = await GET(request("GET"));
    expect(listed.status).toBe(500);
    await expect(listed.json()).resolves.toEqual({
      error: "Could not load Discovery organizations",
    });

    vi.mocked(createDiscoveryOrg).mockRejectedValue(
      new Error("database offline"),
    );
    const created = await POST(
      request("POST", { name: "Acme", type: "recruiter", queryLimit: 100 }),
    );
    expect(created.status).toBe(500);
    await expect(created.json()).resolves.toEqual({
      error: "Could not create the Discovery organization",
    });
  });
});
