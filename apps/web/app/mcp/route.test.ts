// @vitest-environment node

import { describe, expect, it, vi } from "vitest";

import { buildLocalSearchIntent } from "@/map/publicSearch";
import { createPublicMcpServer } from "./publicServer";

import { DELETE, GET, OPTIONS } from "./route";
import { handlePublicMcpRequest } from "./handler";

type JsonRpcTestValue =
  | string
  | number
  | boolean
  | JsonRpcTestValue[]
  | { [key: string]: JsonRpcTestValue };

interface JsonRpcTestRequest {
  jsonrpc: "2.0";
  id: number;
  method: string;
  params?: Record<string, JsonRpcTestValue>;
}

function mcpRequest(body: JsonRpcTestRequest): Request {
  return new Request("http://localhost/mcp", {
    method: "POST",
    headers: {
      Accept: "application/json, text/event-stream",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
}

function post(request: Request): Promise<Response> {
  return handlePublicMcpRequest(request, {
    enforceRateLimit: async () => ({ allowed: true }),
    createServer: () =>
      createPublicMcpServer({
        discoveryDependencies: {
          interpret: async (request) => ({
            intent: buildLocalSearchIntent(request),
            mode: "local",
          }),
        },
      }),
  });
}

describe("/mcp", () => {
  it("negotiates MCP and advertises the production public read-only tools", async () => {
    const initialized = await post(
      mcpRequest({
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: {
          protocolVersion: "2025-11-25",
          capabilities: {},
          clientInfo: { name: "route-test", version: "1.0.0" },
        },
      }),
    );
    const initializedBody = await initialized.json();

    expect(initialized.status).toBe(200);
    expect(initializedBody.result.serverInfo.name).toBe(
      "io.github.rhinehart514/buffalo-projects",
    );
    expect(initializedBody.result.instructions).toContain("find_what_matters");
    // Agents are asked to credit results and pointed at the feeds.
    expect(initializedBody.result.instructions).toContain(
      "name Buffalo Projects and link its page",
    );
    expect(initializedBody.result.instructions).toContain("/funding/feed.json");
    // The person's own work leads, and no agent mistakes this for a sandbox.
    const instructions: string = initializedBody.result.instructions;
    expect(instructions.indexOf("mainly for a person's own work")).toBe(
      instructions.indexOf("Buffalo Projects is ") +
        "Buffalo Projects is ".length,
    );
    expect(instructions).toContain("not a test or sandbox");
    expect(instructions.indexOf("not a test or sandbox")).toBeLessThan(
      instructions.indexOf("find_what_matters"),
    );
    expect(initialized.headers.get("mcp-session-id")).toBeNull();

    const listed = await post(
      mcpRequest({ jsonrpc: "2.0", id: 2, method: "tools/list" }),
    );
    const listedBody = await listed.json();

    expect(listed.status).toBe(200);
    expect(
      listedBody.result.tools.map((tool: { name: string }) => tool.name),
    ).toContain("find_organizations");
    expect(
      listedBody.result.tools.every(
        (tool: {
          annotations: { readOnlyHint: boolean; destructiveHint: boolean };
        }) =>
          tool.annotations.readOnlyHint && !tool.annotations.destructiveHint,
      ),
    ).toBe(true);
    expect(
      listedBody.result.tools.find(
        (tool: { name: string }) => tool.name === "find_what_matters",
      ),
    ).toMatchObject({
      name: "find_what_matters",
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    });
  });

  it("calls the tool and returns source-bounded structured results", async () => {
    const response = await post(
      mcpRequest({
        jsonrpc: "2.0",
        id: 3,
        method: "tools/call",
        params: {
          name: "find_what_matters",
          arguments: {
            request: "entry-level healthcare jobs in Buffalo",
            kinds: ["job"],
            limit: 3,
          },
        },
      }),
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.result.isError).not.toBe(true);
    expect(body.result.structuredContent.boundaries.privacy).toContain(
      "accountless and read-only",
    );
    expect(body.result.structuredContent.results.length).toBeLessThanOrEqual(3);
    expect(JSON.stringify(body.result.structuredContent)).not.toMatch(
      /firebase|uid|apiKeyHash|token/i,
    );
  });

  it("logs the tool name without its arguments", async () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    try {
      await post(
        mcpRequest({
          jsonrpc: "2.0",
          id: 4,
          method: "tools/call",
          params: {
            name: "find_what_matters",
            arguments: { request: "private words", kinds: ["job"], limit: 1 },
          },
        }),
      );
      const lines = info.mock.calls.filter(
        ([prefix]) => prefix === "[mcp-usage]",
      );
      expect(lines).toHaveLength(1);
      expect(JSON.parse(String(lines[0]?.[1]))).toMatchObject({
        endpoint: "/mcp",
        method: "tools/call",
        tool: "find_what_matters",
      });
      expect(String(lines[0]?.[1])).not.toContain("private words");
    } finally {
      info.mockRestore();
    }
  });

  it("answers sign_in without a key with this address's sign-in, so the app opens the browser", async () => {
    const response = await post(
      mcpRequest({
        jsonrpc: "2.0",
        id: 7,
        method: "tools/call",
        params: { name: "sign_in", arguments: {} },
      }),
    );
    expect(response.status).toBe(401);
    expect(response.headers.get("WWW-Authenticate")).toMatch(
      /resource_metadata="[^"]+\/\.well-known\/oauth-protected-resource\/mcp"/u,
    );
    expect(await response.json()).toMatchObject({ id: 7 });
  });

  it("sends a call with a key, sign_in included, to the signed-in server", async () => {
    const keyed = vi.fn(async () => new Response("keyed"));
    const request = mcpRequest({
      jsonrpc: "2.0",
      id: 8,
      method: "tools/call",
      params: { name: "sign_in", arguments: {} },
    });
    request.headers.set("Authorization", "Bearer bpk_test");
    const response = await handlePublicMcpRequest(request, { keyed });
    expect(await response.text()).toBe("keyed");
    expect(keyed).toHaveBeenCalledOnce();
  });

  it("rejects unsupported transport methods", async () => {
    expect(GET().status).toBe(405);
    expect(DELETE().status).toBe(405);
    expect(OPTIONS().status).toBe(204);
  });

  it("sends browser visitors to the ChatGPT setup page", () => {
    const browser = GET(
      new Request("https://buffaloprojects.com/mcp", {
        headers: { Accept: "text/html,application/xhtml+xml,*/*;q=0.8" },
      }),
    );
    expect(browser.status).toBe(303);
    expect(browser.headers.get("Location")).toBe("/chatgpt");

    const behindProxy = GET(
      new Request("https://0.0.0.0:8080/mcp", {
        headers: { Accept: "text/html" },
      }),
    );
    expect(behindProxy.headers.get("Location")).toBe("/chatgpt");

    const client = GET(
      new Request("https://buffaloprojects.com/mcp", {
        headers: { Accept: "text/event-stream" },
      }),
    );
    expect(client.status).toBe(405);
  });
});
