import { describe, expect, it, vi, beforeEach } from "vitest";

vi.mock("@/services/discoveryOrgService", () => ({
  createDiscoveryOrg: vi.fn(),
}));

import { POST } from "../route";
import { createDiscoveryOrg } from "@/services/discoveryOrgService";

function makeRequest(body: Record<string, unknown>): Request {
  return new Request("http://localhost/api/discover/org/signup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/discover/org/signup", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("creates a discovery org account", async () => {
    vi.mocked(createDiscoveryOrg).mockResolvedValue({
      apiKey: "bd_live_secret",
      org: {
        id: "org-1",
        name: "Acme",
        type: "recruiter",
        domain: "acme.com",
        verified: false,
        apiKeyPrefix: "bd_live_secr",
        mcpEnabled: false,
        plan: "free",
        queryCount: 0,
        queryLimit: 100,
        primaryContact: { email: "sarah@acme.com", name: "Sarah" },
      },
    });

    const res = await POST(
      makeRequest({
        name: "Acme",
        contactName: "Sarah",
        email: "sarah@acme.com",
        type: "recruiter",
      }),
    );
    const data = await res.json();

    expect(res.status).toBe(201);
    expect(createDiscoveryOrg).toHaveBeenCalledWith({
      name: "Acme",
      contactName: "Sarah",
      email: "sarah@acme.com",
      type: "recruiter",
    });
    expect(data.apiKey).toBe("bd_live_secret");
  });

  it("requires org name, contact name, and email", async () => {
    const res = await POST(makeRequest({ name: "Acme" }));

    expect(res.status).toBe(400);
    expect(createDiscoveryOrg).not.toHaveBeenCalled();
  });
});
