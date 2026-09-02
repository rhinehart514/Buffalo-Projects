import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/services/discoveryOrgService", () => ({
  verifyDiscoveryOrgRequest: vi.fn(),
  reserveDiscoveryOrgQuery: vi.fn().mockResolvedValue({ ok: true }),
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

import { GET, POST } from "../route";
import { callDiscoveryMcpTool } from "@/services/discoveryMcpService";
import {
  reserveDiscoveryOrgQuery,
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
    vi.mocked(reserveDiscoveryOrgQuery).mockResolvedValue({ ok: true });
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
    expect(reserveDiscoveryOrgQuery).toHaveBeenCalledWith("org-1");
  });

  it("rejects a tool call once the org's query quota is exhausted", async () => {
    vi.mocked(reserveDiscoveryOrgQuery).mockResolvedValue({
      ok: false,
      reason: "quota-exceeded",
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
    expect(reserveDiscoveryOrgQuery).toHaveBeenCalledWith("org-1");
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

  it("does not expose internal tool errors", async () => {
    vi.mocked(callDiscoveryMcpTool).mockRejectedValue(
      new Error("Firestore index and private collection details"),
    );

    const res = await POST(
      makeRequest({
        jsonrpc: "2.0",
        id: 5,
        method: "tools/call",
        params: { name: "search_builders", arguments: {} },
      }),
    );
    const data = await res.json();

    expect(res.status).toBe(500);
    expect(data.error).toEqual({ code: -32603, message: "MCP tool failed" });
    expect(JSON.stringify(data)).not.toContain("Firestore");
  });
});
