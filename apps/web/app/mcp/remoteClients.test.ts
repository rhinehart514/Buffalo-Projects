// @vitest-environment node

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { describe, expect, it } from "vitest";

import {
  deletePublicMcpResponse,
  getPublicMcpResponse,
  handlePublicMcpRequest,
} from "./handler";
import { createPublicMcpServer } from "./publicServer";

import type { PublicNetworkMcpReader } from "@/networkMcp";

const publicReader: PublicNetworkMcpReader = {
  findOrganizations: async () => [],
  getOrganization: async () => null,
  listOrganizationActivity: async (input) => ({
    contractVersion: "1.0.0",
    organizationId: input.organizationId,
    jobs: [],
    events: [],
    spaces: [],
    cohorts: [],
  }),
  getSpace: async () => null,
  listPublicCohorts: async () => [],
  getPublicCohort: async () => null,
  resolveCanonicalIdentity: async () => ({
    canonical: null,
    detailsUrl: null,
    correctionUrl: null,
  }),
};

const endpoint = "https://buffaloprojects.com/mcp";
const requestLog: string[] = [];

/** Routes a remote client's HTTP traffic to the same handlers `app/mcp/route.ts` serves. */
async function routeFetch(
  input: string | URL | Request,
  init?: RequestInit,
): Promise<Response> {
  const request = new Request(input, init);
  requestLog.push(request.method);
  if (request.method === "GET") {
    return getPublicMcpResponse(request);
  }
  if (request.method === "DELETE") {
    return deletePublicMcpResponse(request);
  }
  return handlePublicMcpRequest(request, {
    enforceRateLimit: async () => ({ allowed: true }),
    createServer: () => createPublicMcpServer({ publicReader }),
  });
}

describe("/mcp with a hosted remote client", () => {
  it("connects, lists and calls tools the way Claude, ChatGPT, Cursor and VS Code do", async () => {
    requestLog.length = 0;
    const client = new Client({
      name: "remote-connector-test",
      version: "1.0.0",
    });
    const transport = new StreamableHTTPClientTransport(new URL(endpoint), {
      fetch: routeFetch,
    });
    await client.connect(transport);
    try {
      expect(client.getServerVersion()?.name).toBe("buffalo-projects-public");
      expect(client.getInstructions()).toMatch(
        /search_jobs[\s\S]*search_events/,
      );
      expect(transport.sessionId).toBeUndefined();

      const { tools } = await client.listTools();
      expect(tools).toHaveLength(20);
      for (const tool of tools) {
        // Claude and ChatGPT accept tool names matching this pattern; Cursor limits server + tool names to 60 characters.
        expect(tool.name).toMatch(/^[a-zA-Z0-9_-]{1,64}$/);
        expect(`buffalo_${tool.name}`.length).toBeLessThanOrEqual(60);
        expect(tool.annotations?.readOnlyHint).toBe(true);
      }

      // The SDK client validates structuredContent against each tool's outputSchema.
      const result = await client.callTool({
        name: "list_job_sources",
        arguments: {},
      });
      expect(result.isError).not.toBe(true);
      expect(result.structuredContent).toBeDefined();

      const { resources } = await client.listResources();
      expect(resources.map((resource) => resource.uri)).toContain(
        "buffalo://capabilities",
      );
    } finally {
      await client.close();
    }
    // The optional standalone SSE GET is declined with 405, which clients treat as "no server stream".
    expect(requestLog).toContain("GET");
  });

  it("returns a legacy error to a 2026-07-28 request so modern clients fall back to initialize", async () => {
    const response = await routeFetch(endpoint, {
      method: "POST",
      headers: {
        Accept: "application/json, text/event-stream",
        "Content-Type": "application/json",
        "MCP-Protocol-Version": "2026-07-28",
        "Mcp-Method": "server/discover",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "server/discover",
        params: {
          _meta: { "io.modelcontextprotocol/protocolVersion": "2026-07-28" },
        },
      }),
    });
    const body = await response.json();
    expect(response.status).toBe(400);
    // -32020..-32099 is reserved for modern protocol errors; anything else tells the client to fall back.
    expect(body.error.code >= -32099 && body.error.code <= -32020).toBe(false);
  });

  it("admits server-side connector requests, which carry no Origin", async () => {
    const response = await routeFetch(endpoint, {
      method: "POST",
      headers: {
        Accept: "application/json, text/event-stream",
        "Content-Type": "application/json",
        "MCP-Protocol-Version": "2025-06-18",
        "User-Agent": "Claude-User",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        method: "notifications/initialized",
      }),
    });
    expect(response.status).toBe(202);
  });
});
