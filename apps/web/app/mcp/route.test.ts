// @vitest-environment node

import { describe, expect, it, vi } from "vitest";

import { buildLocalSearchIntent } from "@/search/publicSearch";
import { createPublicMcpServer } from "@/adapters/mcp/publicServer";

import { DELETE, GET, OPTIONS } from "./route";
import { handlePublicMcpRequest } from "./handler";
import { PUBLIC_MCP_TOOLS } from "@/adapters/mcp/serverCard";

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

const SIGN_IN =
  /^Bearer .*resource_metadata="[^"]+\/\.well-known\/oauth-protected-resource\/mcp"/u;

function call(name: string, args: Record<string, JsonRpcTestValue>): Request {
  return mcpRequest({
    jsonrpc: "2.0",
    id: 9,
    method: "tools/call",
    params: { name, arguments: args },
  });
}

/** One request with no working key, and the usage line it left. */
async function withoutKey(
  request: Request,
  overrides: Parameters<typeof handlePublicMcpRequest>[1] = {},
) {
  const info = vi.spyOn(console, "info").mockImplementation(() => {});
  try {
    const response = await handlePublicMcpRequest(request, {
      limitIp: async () => ({ allowed: true }),
      authenticate: async () => null,
      createServer: () => {
        throw new Error("a signed-in server is never built without a key");
      },
      ...overrides,
    });
    const line = info.mock.calls.find(([prefix]) => prefix === "[mcp-usage]");
    return { response, logged: JSON.parse(String(line?.[1] ?? "null")) };
  } finally {
    info.mockRestore();
  }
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
    "asks %s with a key that stopped working to sign in again, never quietly dropping the person's projects",
    async (method) => {
      for (const authorization of ["Bearer bpk_revoked.secret", "Basic eDp5"]) {
        const request = mcpRequest({ jsonrpc: "2.0", id: 7, method });
        request.headers.set("Authorization", authorization);
        const { response, logged } = await withoutKey(request);
        expect(logged).toMatchObject({ method: "refused" });
        expect(response.status).toBe(401);
        expect(response.headers.get("WWW-Authenticate")).toMatch(SIGN_IN);
        expect((await response.json()).error.message).toMatch(
          /^Not signed in/u,
        );
      }
    },
  );

  it("connects and lists every tool without a key, saying which need sign-in", async () => {
    const connected = await withoutKey(
      mcpRequest({
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: {
          protocolVersion: "2025-11-25",
          capabilities: {},
          clientInfo: { name: "claude-ai", version: "1.0.0" },
        },
      }),
    );
    expect(connected.response.status).toBe(200);
    // Which app connected is how people are told from crawlers.
    expect(connected.logged).toMatchObject({
      method: "initialize",
      client: "claude-ai",
      account: null,
    });
    const { instructions } = (await connected.response.json()).result;
    expect(instructions).toMatch(/^Buffalo Projects needs no account/u);
    expect(instructions).not.toContain("every connection is signed in");
    // Claude Code cuts the rest, silently.
    expect(instructions.length).toBeLessThan(4_500);

    const { response } = await withoutKey(
      mcpRequest({ jsonrpc: "2.0", id: 2, method: "tools/list" }),
    );
    expect(response.status).toBe(200);
    const tools: {
      name: string;
      _meta: { securitySchemes: { type: string }[] };
    }[] = (await response.json()).result.tools;
    const open = tools.filter((tool) =>
      tool._meta.securitySchemes.some(({ type }) => type === "noauth"),
    );
    expect(open.map((tool) => tool.name).sort()).toEqual(
      [...PUBLIC_MCP_TOOLS].sort(),
    );
    expect(tools.map((tool) => tool.name)).toContain("buffalo.project");
    expect(tools.map((tool) => tool.name)).not.toContain("buffalo.update");
  });

  it("runs a public tool without a key and logs it with no account", async () => {
    const { response, logged } = await withoutKey(
      call("search_funding", { limit: 1 }),
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("WWW-Authenticate")).toBeNull();
    expect((await response.json()).result.isError).not.toBe(true);
    expect(logged).toMatchObject({
      method: "tools/call",
      tool: "search_funding",
      ok: true,
      account: null,
    });
  });

  it("opens sign-in when a caller without a key reaches for a person's own work", async () => {
    // Every own tool, including the rename one no signed-out caller is shown.
    for (const tool of [
      "buffalo.project",
      "buffalo.record",
      "buffalo.update",
    ]) {
      const { response, logged } = await withoutKey(call(tool, {}));
      expect(response.status).toBe(401);
      const challenge = response.headers.get("WWW-Authenticate");
      expect(challenge).toMatch(SIGN_IN);
      const body = await response.json();
      expect(body.id).toBe(9);
      expect(body.result.isError).toBe(true);
      expect(body.result._meta["mcp/www_authenticate"]).toEqual([challenge]);
      expect(logged).toMatchObject({
        method: "refused",
        reason: "no-key",
        tool,
      });
    }
  });

  it("can't be talked past sign-in or the rate limit with a batch", async () => {
    const batch = (names: string[]) =>
      new Request("http://localhost/mcp", {
        method: "POST",
        headers: {
          Accept: "application/json, text/event-stream",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(
          names.map((name, id) => ({
            jsonrpc: "2.0",
            id,
            method: "tools/call",
            params: { name, arguments: {} },
          })),
        ),
      });
    const hidden = await withoutKey(batch(["search_jobs", "buffalo.project"]));
    expect(hidden.response.status).toBe(401);
    const many = await withoutKey(batch(["search_jobs", "search_jobs"]));
    expect(many.response.status).toBe(400);
    // The rate limit comes before anything else.
    const limited = await handlePublicMcpRequest(call("search_jobs", {}), {
      limitIp: async () => ({ allowed: false }),
    });
    expect(limited.status).toBe(429);
  });

  it("never gives the server that runs a signed-out call a person's own tools", async () => {
    const asked: boolean[] = [];
    const createOpenServer = (_: Request, listsOwnTools: boolean) => {
      asked.push(listsOwnTools);
      return createPublicMcpServer({ signedOut: true });
    };
    await withoutKey(call("search_funding", { limit: 1 }), {
      createOpenServer,
    });
    await withoutKey(
      mcpRequest({ jsonrpc: "2.0", id: 2, method: "tools/list" }),
      { createOpenServer },
    );
    expect(asked).toEqual([false, true]);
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
