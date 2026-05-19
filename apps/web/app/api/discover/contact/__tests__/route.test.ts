import { describe, expect, it, vi, beforeEach } from "vitest";

const { mockDocSet, mockDocGet, mockCollection } = vi.hoisted(() => {
  const mockDocSet = vi.fn().mockResolvedValue(undefined);
  const mockDocGet = vi.fn().mockResolvedValue({
    exists: true,
    data: () => ({
      discoveryEnabled: true,
      allowedOrgTypes: ["recruiter"],
    }),
  });
  const mockDoc = vi.fn(() => ({
    get: mockDocGet,
    set: mockDocSet,
    id: "contact-1",
  }));
  const mockCollection = vi.fn(() => ({
    doc: mockDoc,
  }));
  return { mockDocSet, mockDocGet, mockCollection };
});

vi.mock("@/services/firebaseAdmin", () => ({
  adminDb: {
    collection: mockCollection,
  },
}));

vi.mock("@/services/discoveryOrgService", () => ({
  verifyDiscoveryOrgRequest: vi.fn(),
}));

vi.mock("@/services/discoveryAnalyticsService", () => ({
  recordDiscoveryEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/services/discoveryNotificationService", () => ({
  sendDiscoveryContactRequestEmail: vi.fn().mockResolvedValue(undefined),
}));

import { POST } from "../route";
import { verifyDiscoveryOrgRequest } from "@/services/discoveryOrgService";

function makeRequest(body: Record<string, unknown>): Request {
  return new Request("http://localhost/api/discover/contact", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/discover/contact", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(verifyDiscoveryOrgRequest).mockResolvedValue({
      orgId: "org-1",
      org: {
        id: "org-1",
        name: "Acme",
        type: "recruiter",
        domain: "acme.com",
        verified: true,
        apiKeyPrefix: "bd_live_abc",
        mcpEnabled: false,
        plan: "free",
        queryCount: 0,
        queryLimit: 100,
        primaryContact: { email: "s@acme.com", name: "Sarah" },
      },
    });
    mockDocGet.mockResolvedValue({
      exists: true,
      data: () => ({
        discoveryEnabled: true,
        allowedOrgTypes: ["recruiter"],
      }),
    });
  });

  it("creates a contact request for a consenting builder", async () => {
    const res = await POST(
      makeRequest({ builderId: "builder-1", message: "Would love to chat" }),
    );
    const data = await res.json();

    expect(res.status).toBe(201);
    expect(mockCollection).toHaveBeenCalledWith("builderSearchIndex");
    expect(mockCollection).toHaveBeenCalledWith("contactRequests");
    expect(mockDocSet).toHaveBeenCalledWith(
      expect.objectContaining({
        orgId: "org-1",
        builderId: "builder-1",
        message: "Would love to chat",
        status: "pending",
      }),
    );
    expect(data.request.id).toBe("contact-1");
  });

  it("blocks contact when builder did not consent to org type", async () => {
    mockDocGet.mockResolvedValue({
      exists: true,
      data: () => ({
        discoveryEnabled: true,
        allowedOrgTypes: ["accelerator"],
      }),
    });

    const res = await POST(
      makeRequest({ builderId: "builder-1", message: "Would love to chat" }),
    );

    expect(res.status).toBe(403);
  });
});
