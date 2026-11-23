// @vitest-environment node
// The route bounds the body by rebuilding the Request; jsdom's AbortSignal is
// not the one Node's Request accepts.

import { beforeEach, describe, expect, it, vi } from "vitest";

import { createDiscoveryMcpServer } from "@/discovery/discoveryMcpService";

import { GET } from "../route";
import { createDiscoveryMcpPostHandler } from "../handler";

const callDiscoveryMcpTool = vi.fn();
const reserveDiscoveryOrgQuery = vi.fn();
const verifyDiscoveryOrgRequest = vi.fn();
const POST = createDiscoveryMcpPostHandler({
  limitIp: async () => ({ allowed: true }),
  limit: async () => ({ allowed: true }),
  verify: verifyDiscoveryOrgRequest,
  reserve: reserveDiscoveryOrgQuery,
  createServer: (identity) =>
    createDiscoveryMcpServer(identity, { callTool: callDiscoveryMcpTool }),
});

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

function makeRequest<T>(body: T): Request {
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
    verifyDiscoveryOrgRequest.mockResolvedValue(identity);
    reserveDiscoveryOrgQuery.mockResolvedValue({ ok: true });
  });

  it("advertises the standard Streamable HTTP transport", async () => {
    const res = GET(new Request("http://localhost/api/mcp"));
    const data = await res.json();

    expect(data).toMatchObject({
      name: "Buffalo Discovery MCP",
      transport: "MCP Streamable HTTP",
      canonicalWrites: false,
    });
  });

  it("rejects JSON-RPC batches before dispatching unmetered calls", async () => {
    const response = await POST(
      makeRequest([
        {
          jsonrpc: "2.0",
          id: 1,
          method: "tools/call",
          params: { name: "search_builders", arguments: {} },
        },
        {
          jsonrpc: "2.0",
          id: 2,
          method: "tools/call",
          params: { name: "search_builders", arguments: {} },
        },
      ]),
    );
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: { code: -32600 } });
    expect(callDiscoveryMcpTool).not.toHaveBeenCalled();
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

  it("advertises only the Grid's public stages on search_builders", async () => {
    const res = await POST(
      makeRequest({ jsonrpc: "2.0", id: 4, method: "tools/list" }),
    );
    const data = await res.json();
    const search = data.result.tools.find(
      (tool: { name: string }) => tool.name === "search_builders",
    );

    expect(search.inputSchema.properties.projectStage.items.enum).toEqual([
      "idea",
      "building",
      "live",
    ]);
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
    callDiscoveryMcpTool.mockResolvedValue({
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
    reserveDiscoveryOrgQuery.mockResolvedValue({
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
    verifyDiscoveryOrgRequest.mockResolvedValue(null);

    const res = await POST(
      makeRequest({ jsonrpc: "2.0", id: 3, method: "tools/list" }),
    );
    const data = await res.json();

    expect(res.status).toBe(401);
    expect(data.error.message).toBe("Unauthorized");
  });

  it("describes the endpoint over GET", async () => {
    const res = await GET(new Request("http://localhost/api/mcp"));
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.tools[0]).toBe("search_builders");
  });

  it("does not expose internal tool errors", async () => {
    callDiscoveryMcpTool.mockRejectedValue(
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

  it("limits by IP and bounds the body before verifying the key", async () => {
    const limitIp = vi
      .fn()
      .mockResolvedValueOnce({
        allowed: false,
        response: Response.json({ code: "RATE_LIMITED" }, { status: 429 }),
      })
      .mockResolvedValue({ allowed: true });
    const guarded = createDiscoveryMcpPostHandler({
      limitIp,
      limit: async () => ({ allowed: true }),
      verify: verifyDiscoveryOrgRequest,
      reserve: reserveDiscoveryOrgQuery,
    });

    const limited = await guarded(
      makeRequest({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
    );
    const oversized = await guarded(
      makeRequest({ jsonrpc: "2.0", pad: "x".repeat(70_000) }),
    );

    expect(limited.status).toBe(429);
    expect(limited.headers.get("Access-Control-Allow-Origin")).toBe("*");
    expect(oversized.status).toBe(413);
    expect(verifyDiscoveryOrgRequest).not.toHaveBeenCalled();
  });
});
