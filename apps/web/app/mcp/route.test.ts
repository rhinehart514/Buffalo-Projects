import { describe, expect, it } from "vitest";

import { buildLocalSearchIntent } from "@/map/publicSearch";
import { createPublicBuffaloMcpServer } from "@/map/publicMcp";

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
      createPublicBuffaloMcpServer({
        interpret: async (request) => ({
          intent: buildLocalSearchIntent(request),
          mode: "local",
        }),
      }),
  });
}

describe("/mcp", () => {
  it("negotiates MCP and advertises only the public read-only tool", async () => {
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
      "buffalo-projects-public",
    );
    expect(initializedBody.result.instructions).toContain("find_what_matters");
    expect(initialized.headers.get("mcp-session-id")).toBeNull();

    const listed = await post(
      mcpRequest({ jsonrpc: "2.0", id: 2, method: "tools/list" }),
    );
    const listedBody = await listed.json();

    expect(listed.status).toBe(200);
    expect(listedBody.result.tools).toHaveLength(1);
    expect(listedBody.result.tools[0]).toMatchObject({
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

  it("rejects unsupported transport methods", async () => {
    expect(GET().status).toBe(405);
    expect(DELETE().status).toBe(405);
    expect(OPTIONS().status).toBe(204);
  });
});
