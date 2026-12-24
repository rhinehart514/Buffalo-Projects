// @vitest-environment node

import { describe, expect, it, vi } from "vitest";

import { buildLocalSearchIntent } from "@/search/publicSearch";
import { createPublicMcpServer } from "./publicServer";

import { DELETE, GET, OPTIONS } from "./route";
import { handlePublicMcpRequest } from "./handler";

import { signedInMcp } from "@/test/signedInMcp";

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
  return signedInMcp(request, {
    limitIp: async () => ({ allowed: true }),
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
            query: "entry-level healthcare jobs in Buffalo",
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
      "This search is read-only.",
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
            arguments: { query: "private words", kinds: ["job"], limit: 1 },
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
        ok: true,
        account: expect.stringMatching(/^[0-9a-f]{12}$/u),
        results: expect.any(Number),
        ms: expect.any(Number),
      });
      expect(String(lines[0]?.[1])).not.toContain("private words");
    } finally {
      info.mockRestore();
    }
  });

  it.each(["initialize", "tools/list", "tools/call"])(
    "asks %s without a key, or with a revoked one, to sign in, so the app opens the browser",
    async (method) => {
      const noKeyDeps = {
        limitIp: async () => ({ allowed: true }),
        authenticate: async () => null,
        createServer: () => {
          throw new Error("no server is built before sign-in");
        },
      };
      for (const authorization of [null, "Bearer bpk_revoked.secret"]) {
        const request = mcpRequest({ jsonrpc: "2.0", id: 7, method });
        if (authorization) {
          request.headers.set("Authorization", authorization);
        }
        const info = vi.spyOn(console, "info").mockImplementation(() => {});
        const response = await handlePublicMcpRequest(request, noKeyDeps);
        // A call turned away is still counted, with why.
        expect(JSON.parse(String(info.mock.calls[0]?.[1]))).toMatchObject({
          method: "refused",
          reason: authorization ? "bad-key" : "no-key",
        });
        info.mockRestore();
        expect(response.status).toBe(401);
        expect(response.headers.get("WWW-Authenticate")).toMatch(
          /resource_metadata="[^"]+\/\.well-known\/oauth-protected-resource\/mcp"/u,
        );
        expect((await response.json()).error.message).toMatch(
          /^Not signed in/u,
        );
      }
    },
  );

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
    expect(browser.headers.get("Location")).toBe("/developers#chatgpt");

    const behindProxy = GET(
      new Request("https://0.0.0.0:8080/mcp", {
        headers: { Accept: "text/html" },
      }),
    );
    expect(behindProxy.headers.get("Location")).toBe("/developers#chatgpt");

    const client = GET(
      new Request("https://buffaloprojects.com/mcp", {
        headers: { Accept: "text/event-stream" },
      }),
    );
    expect(client.status).toBe(405);
  });
});
