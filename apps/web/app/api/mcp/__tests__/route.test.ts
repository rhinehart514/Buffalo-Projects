import { beforeEach, describe, expect, it, vi } from "vitest";

import type * as DiscoveryMcpService from "@/services/discoveryMcpService";

vi.mock("@/services/discoveryOrgService", () => ({
  verifyDiscoveryOrgRequest: vi.fn(),
  reserveDiscoveryOrgQuery: vi.fn().mockResolvedValue({ ok: true }),
}));

vi.mock("@/middleware/rateLimit", () => ({
  enforceApiRateLimit: vi.fn().mockResolvedValue({ allowed: true }),
}));

const mockCallDiscoveryMcpTool = vi.hoisted(() => vi.fn());

vi.mock("@/services/discoveryMcpService", async (importOriginal) => {
  const actual = await importOriginal<typeof DiscoveryMcpService>();
  return {
    ...actual,
    callDiscoveryMcpTool: mockCallDiscoveryMcpTool,
    createDiscoveryMcpServer: (
      identity: Parameters<typeof actual.createDiscoveryMcpServer>[0],
    ) =>
      actual.createDiscoveryMcpServer(identity, {
        callTool: mockCallDiscoveryMcpTool,
      }),
  };
});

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
      Accept: "application/json, text/event-stream",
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

  it("advertises the standard Streamable HTTP transport", async () => {
    const res = GET();
    const data = await res.json();

    expect(data).toMatchObject({
      name: "Buffalo Discovery MCP",
      transport: "MCP Streamable HTTP",
      canonicalWrites: false,
    });
  });

  it("negotiates the current MCP protocol and SDK capabilities", async () => {
    const response = await POST(
      makeRequest({
        jsonrpc: "2.0",
        id: 8,
        method: "initialize",
        params: {
          protocolVersion: "2025-11-25",
          capabilities: {},
          clientInfo: { name: "route-test", version: "1.0.0" },
        },
      }),
    );
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.result).toMatchObject({
      protocolVersion: "2025-11-25",
      serverInfo: { name: "buffalo-discovery", version: "1.0.0" },
      capabilities: {
        tools: {},
        resources: {},
        prompts: {},
      },
    });
  });

  it("lists discovery tools", async () => {
    const res = await POST(
      makeRequest({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
    );
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(
      data.result.tools.map((tool: { name: string }) => tool.name),
    ).toEqual(
      expect.arrayContaining([
        "search_builders",
        "get_builder",
        "get_project",
        "save_builder_search",
        "list_saved_builder_searches",
        "delete_saved_builder_search",
      ]),
    );
    expect(
      data.result.tools.find(
        (tool: { name: string }) => tool.name === "delete_saved_builder_search",
      ).annotations,
    ).toMatchObject({ readOnlyHint: false, destructiveHint: true });
  });

  it("advertises consent-scoped resources and a search-planning prompt", async () => {
    const resources = await POST(
      makeRequest({
        jsonrpc: "2.0",
        id: 6,
        method: "resources/templates/list",
      }),
    );
    const resourcesBody = await resources.json();
    const prompts = await POST(
      makeRequest({ jsonrpc: "2.0", id: 7, method: "prompts/list" }),
    );
    const promptsBody = await prompts.json();

    expect(
      resourcesBody.result.resourceTemplates.map(
        (resource: { name: string }) => resource.name,
      ),
    ).toEqual(
      expect.arrayContaining(["discovery-builder", "discovery-project"]),
    );
    expect(promptsBody.result.prompts[0].name).toBe("plan_builder_search");
    expect(reserveDiscoveryOrgQuery).not.toHaveBeenCalled();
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
    expect(data.tools[0]).toBe("search_builders");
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

    expect(res.status).toBe(200);
    expect(data.result).toMatchObject({
      isError: true,
      content: [{ text: "Discovery tool failed." }],
    });
    expect(JSON.stringify(data)).not.toContain("Firestore");
  });
});
