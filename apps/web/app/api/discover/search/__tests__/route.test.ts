import { describe, expect, it, vi, beforeEach } from "vitest";

vi.mock("@/middleware/rateLimit", () => ({
  enforceApiRateLimit: vi.fn().mockResolvedValue({ allowed: true }),
}));

vi.mock("@/services/discoverySearchService", () => ({
  searchBuildersForDiscovery: vi.fn(),
}));

vi.mock("@/services/discoveryOrgService", () => ({
  verifyDiscoveryOrgRequest: vi.fn().mockResolvedValue(null),
  incrementDiscoveryOrgUsage: vi.fn(),
}));

vi.mock("@/services/discoveryAnalyticsService", () => ({
  recordDiscoveryEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/services/discoveryNotificationService", () => ({
  sendDiscoverySearchImpressionEmail: vi.fn().mockResolvedValue(undefined),
}));

const { mockBatchSet, mockBatchCommit, mockCollection } = vi.hoisted(() => {
  const mockBatchSet = vi.fn();
  const mockBatchCommit = vi.fn().mockResolvedValue(undefined);
  const mockDoc = vi.fn(() => ({ id: "doc-1" }));
  const mockCollection = vi.fn(() => ({ doc: mockDoc }));
  return { mockBatchSet, mockBatchCommit, mockCollection };
});

vi.mock("@/services/firebaseAdmin", () => ({
  adminDb: {
    collection: mockCollection,
    batch: () => ({ set: mockBatchSet, commit: mockBatchCommit }),
  },
}));

import { POST } from "../route";
import { enforceApiRateLimit } from "@/middleware/rateLimit";
import { searchBuildersForDiscovery } from "@/services/discoverySearchService";
import {
  incrementDiscoveryOrgUsage,
  verifyDiscoveryOrgRequest,
} from "@/services/discoveryOrgService";

function makeRequest(body: Record<string, unknown>): Request {
  return new Request("http://localhost/api/discover/search", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/discover/search", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(enforceApiRateLimit).mockResolvedValue({ allowed: true });
    vi.mocked(verifyDiscoveryOrgRequest).mockResolvedValue(null);
  });

  it("searches builders programmatically", async () => {
    vi.mocked(searchBuildersForDiscovery).mockResolvedValue({
      total: 1,
      parsedFilters: {
        skills: ["react"],
      },
      builders: [
        {
          id: "builder-1",
          handle: "jane",
          name: "Jane",
          skills: ["react"],
          projectCount: 2,
          vouchCount: 1,
          proofDensityScore: 29,
          matchReasons: ["Matched skills from projects and profile"],
          evidenceTypes: ["github", "vouch"],
          projects: [],
        },
      ],
    });

    const res = await POST(
      makeRequest({
        query: "react builders with github proof",
        orgType: "accelerator",
        skills: ["react"],
        projectStage: ["launched", "bad-stage"],
        limit: 10,
      }),
    );
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(searchBuildersForDiscovery).toHaveBeenCalledWith({
      query: "react builders with github proof",
      orgType: "accelerator",
      skills: ["react"],
      graduationYear: undefined,
      location: undefined,
      school: undefined,
      projectStage: ["launched"],
      evidenceTypes: undefined,
      minVouches: undefined,
      minProjects: undefined,
      limit: 10,
      offset: undefined,
    });
    expect(data.total).toBe(1);
    expect(data.builders[0].matchReasons).toEqual([
      "Matched skills from projects and profile",
    ]);
  });

  it("records searches and impressions for authenticated orgs", async () => {
    vi.mocked(verifyDiscoveryOrgRequest).mockResolvedValue({
      orgId: "org-1",
      org: {
        id: "org-1",
        name: "Acme",
        type: "accelerator",
        domain: "acme.com",
        verified: true,
        apiKeyPrefix: "bd_live_abc",
        mcpEnabled: false,
        plan: "free",
        queryCount: 0,
        queryLimit: 100,
        primaryContact: { email: "a@acme.com", name: "A" },
      },
    });
    vi.mocked(searchBuildersForDiscovery).mockResolvedValue({
      total: 1,
      parsedFilters: { skills: ["react"] },
      builders: [
        {
          id: "builder-1",
          handle: "jane",
          name: "Jane",
          skills: ["react"],
          projectCount: 1,
          vouchCount: 0,
          proofDensityScore: 8,
          matchReasons: ["Matched skills from projects and profile"],
          evidenceTypes: [],
          projects: [],
        },
      ],
    });

    const res = await POST(
      makeRequest({ query: "react", orgType: "recruiter" }),
    );

    expect(res.status).toBe(200);
    expect(searchBuildersForDiscovery).toHaveBeenCalledWith(
      expect.objectContaining({ orgType: "accelerator" }),
    );
    expect(mockBatchSet).toHaveBeenCalledTimes(2);
    expect(mockBatchCommit).toHaveBeenCalled();
    expect(incrementDiscoveryOrgUsage).toHaveBeenCalledWith("org-1");
  });

  it("returns rate limit response when limited", async () => {
    vi.mocked(enforceApiRateLimit).mockResolvedValue({
      allowed: false,
      response: new Response(JSON.stringify({ error: "Too many requests" }), {
        status: 429,
      }),
    });

    const res = await POST(makeRequest({ query: "founders" }));
    const data = await res.json();

    expect(res.status).toBe(429);
    expect(data.error).toBe("Too many requests");
    expect(searchBuildersForDiscovery).not.toHaveBeenCalled();
  });
});
