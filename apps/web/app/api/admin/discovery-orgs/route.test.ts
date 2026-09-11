import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/adminAuth", () => ({ verifyAdmin: vi.fn() }));
vi.mock("@/services/discoveryOrgAdminService", () => ({
  createDiscoveryOrg: vi.fn(),
  listDiscoveryOrgsForAdmin: vi.fn(),
}));

import { verifyAdmin } from "@/lib/adminAuth";
import {
  createDiscoveryOrg,
  listDiscoveryOrgsForAdmin,
} from "@/services/discoveryOrgAdminService";
import { GET, POST } from "./route";

const request = (method: "GET" | "POST", body?: unknown) =>
  new Request("https://example.com/api/admin/discovery-orgs", {
    method,
    headers: {
      Authorization: "Bearer admin-token",
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });

describe("/api/admin/discovery-orgs", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(verifyAdmin).mockResolvedValue({ uid: "admin-1" } as never);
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
    vi.mocked(verifyAdmin).mockResolvedValue(null);

    const response = await GET(request("GET"));

    expect(response.status).toBe(403);
    expect(listDiscoveryOrgsForAdmin).not.toHaveBeenCalled();
  });
});
