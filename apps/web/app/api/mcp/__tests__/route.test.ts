import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/services/discoveryOrgService", () => ({
  verifyDiscoveryOrgRequest: vi.fn(),
  incrementDiscoveryOrgUsage: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/services/discoveryMcpService", () => ({
  discoveryMcpTools: [
    {
      name: "search_builders",
      description: "Search builders",
      inputSchema: { type: "object" },
    },
  ],
  callDiscoveryMcpTool: vi.fn(),
}));

vi.mock("@/services/discoveryAnalyticsService", () => ({
  recordDiscoveryMcpToolCall: vi.fn().mockResolvedValue(undefined),
}));

import { GET, POST } from "../route";
import { callDiscoveryMcpTool } from "@/services/discoveryMcpService";
import {
  incrementDiscoveryOrgUsage,
  verifyDiscoveryOrgRequest,
} from "@/services/discoveryOrgService";

const identity = {
  orgId: "org-1",
  org: {
    id: "org-1",
    name: "Acme",
    type: "accelerator" as const,
    domain: "acme.com",
    verified: true,
    apiKeyPrefix: "bd_live_abc",
    mcpEnabled: true,
    plan: "free" as const,
    queryCount: 0,
    queryLimit: 100,
    primaryContact: { email: "a@acme.com", name: "A" },
  },
};

function makeRequest(body: Record<string, unknown>): Request {
  return new Request("http://localhost/api/mcp", {
    method: "POST",
    headers: {
      Authorization: "Bearer bd_live_secret",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
}

describe("/api/mcp", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(verifyDiscoveryOrgRequest).mockResolvedValue(identity);
  });

  it("advertises its read-only compatibility boundary", async () => {
    const res = GET();
    const data = await res.json();

    expect(data).toMatchObject({
      name: "Buffalo Discovery MCP",
      mode: "read-only-compatibility",
      canonicalWrites: false,
    });
  });

  it("lists discovery tools", async () => {
    const res = await POST(
      makeRequest({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
    );
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.result.tools[0].name).toBe("search_builders");
  });

  it("calls discovery MCP tools through JSON-RPC", async () => {
    vi.mocked(callDiscoveryMcpTool).mockResolvedValue({
      total: 1,
      builders: [{ handle: "maya" }],
    });

    const res = await POST(
      makeRequest({
        jsonrpc: "2.0",
        id: 2,
        method: "tools/call",
        params: {
          name: "search_builders",
          arguments: { query: "react founders" },
        },
      }),
    );
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(callDiscoveryMcpTool).toHaveBeenCalledWith(
      identity,
      "search_builders",
      { query: "react founders" },
    );
    expect(data.result.content[0].text).toContain('"total": 1');
    expect(incrementDiscoveryOrgUsage).toHaveBeenCalledWith("org-1");
  });

  it("rejects a tool call once the org's query quota is exhausted", async () => {
    vi.mocked(verifyDiscoveryOrgRequest).mockResolvedValue({
      ...identity,
      org: { ...identity.org, queryCount: 100, queryLimit: 100 },
    });

    const res = await POST(
      makeRequest({
        jsonrpc: "2.0",
        id: 4,
        method: "tools/call",
        params: { name: "search_builders", arguments: {} },
      }),
    );
    const data = await res.json();

    expect(res.status).toBe(429);
    expect(data.error.code).toBe(-32002);
    expect(callDiscoveryMcpTool).not.toHaveBeenCalled();
    expect(incrementDiscoveryOrgUsage).not.toHaveBeenCalled();
  });

  it("rejects unauthenticated requests", async () => {
    vi.mocked(verifyDiscoveryOrgRequest).mockResolvedValue(null);

    const res = await POST(
      makeRequest({ jsonrpc: "2.0", id: 3, method: "tools/list" }),
    );
    const data = await res.json();

    expect(res.status).toBe(401);
    expect(data.error.message).toBe("Unauthorized");
  });

  it("describes the endpoint over GET", async () => {
    const res = await GET();
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.tools[0].name).toBe("search_builders");
  });
});
