// @vitest-environment node
// The route bounds the body by rebuilding the Request; jsdom's AbortSignal is
// not the one Node's Request accepts.

import { RECORD_TOOL_NAMES } from "buffalo-projects-mcp/servers";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createAgentMcpPostHandler } from "./handler";
import { DELETE, GET } from "./route";

import type { ActorGrant } from "@/projectRecord/core";

const AGENT_KEY = "bpk_abc123.secretsecretsecretsecret";
const ACCOUNT_KEY = "bp_accountkey";
const BASE_URL = "https://record.test";

function grantFor(keyId: string): ActorGrant {
  return {
    actor: { kind: "agent", keyId, holderId: "uid-1", label: "Claude" },
    principalId: "uid-1",
    scopes: ["read", "record", "loops"],
    projectIds: null,
  };
}

const keys = new Map([
  [AGENT_KEY, grantFor("abc123")],
  [ACCOUNT_KEY, grantFor("account:uid-1")],
]);

function handler(options: { recordOpen?: boolean } = {}) {
  return createAgentMcpPostHandler({
    limitIp: async () => ({ allowed: true }),
    limit: async () => ({ allowed: true }),
    authenticate: async (request) =>
      keys.get(
        (request.headers.get("Authorization") ?? "").replace("Bearer ", ""),
      ) ?? null,
    recordOpenFor: () => options.recordOpen ?? true,
    baseUrl: () => BASE_URL,
  });
}

const initialize = {
  protocolVersion: "2025-11-25",
  capabilities: {},
  clientInfo: { name: "agent-mcp-test", version: "1.0.0" },
};

const portfolioCall = { name: "buffalo.portfolio", arguments: {} };
type RpcParams = typeof initialize | typeof portfolioCall;

let id = 0;
function rpc(
  method: string,
  params: RpcParams | undefined,
  headers: Record<string, string> = {},
): Request {
  id += 1;
  return new Request("https://buffaloprojects.com/api/agent/mcp", {
    method: "POST",
    headers: {
      Accept: "application/json, text/event-stream",
      "Content-Type": "application/json",
      ...headers,
    },
    // An undefined params is left out of the JSON.
    body: JSON.stringify({ jsonrpc: "2.0", id, method, params }),
  });
}

interface RpcReply {
  result?: {
    serverInfo?: { name: string };
    instructions?: string;
    tools?: { name: string }[];
    isError?: boolean;
  };
  error?: { code: number; message: string };
}

async function reply(response: Response): Promise<RpcReply> {
  // SAFETY: every answer here is one JSON-RPC message; each test asserts the fields it reads.
  return (await response.json()) as RpcReply;
}

async function toolNames(
  post: (request: Request) => Promise<Response>,
  key: string,
): Promise<string[]> {
  const listed = await post(
    rpc("tools/list", undefined, { Authorization: `Bearer ${key}` }),
  );
  expect(listed.status).toBe(200);
  return ((await reply(listed)).result?.tools ?? []).map((tool) => tool.name);
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("/api/agent/mcp", () => {
  it("serves an agent key the project record over stateless Streamable HTTP", async () => {
    const post = handler();
    const initialized = await post(
      rpc("initialize", initialize, { Authorization: `Bearer ${AGENT_KEY}` }),
    );
    const body = await reply(initialized);

    expect(initialized.status).toBe(200);
    expect(initialized.headers.get("mcp-session-id")).toBeNull();
    expect(initialized.headers.get("Cache-Control")).toBe("private, no-store");
    expect(body.result?.serverInfo?.name).toBe("buffalo-projects-record");
    expect(body.result?.instructions).toContain("buffalo.wait");

    const names = await toolNames(post, AGENT_KEY);
    for (const name of [
      ...RECORD_TOOL_NAMES,
      "buffalo.wait",
      "buffalo.board",
      "buffalo.pipeline_start",
    ]) {
      expect(names).toContain(name);
    }
    expect(names).toHaveLength(27);
    // Account tools call routes that refuse agent keys, so they stay off.
    expect(names).not.toContain("buffalo.log_work");
  });

  it("serves an account key its account tools, plus the record while it is open", async () => {
    const open = await toolNames(handler(), ACCOUNT_KEY);
    expect(open).toContain("buffalo.log_work");
    expect(open).toContain("buffalo.portfolio");
    // Nothing here reads the server's own disk.
    expect(open).not.toContain("buffalo.scan_repo");

    const closed = await toolNames(handler({ recordOpen: false }), ACCOUNT_KEY);
    expect(closed).toContain("buffalo.log_work");
    expect(closed).not.toContain("buffalo.portfolio");
  });

  it("runs each tool as the key's owner against the site's own API", async () => {
    const calls: { url: string; authorization: string | null }[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        calls.push({
          url: String(input),
          authorization: new Headers(init?.headers).get("authorization"),
        });
        return Response.json({ projects: [] });
      }),
    );

    const called = await handler()(
      rpc("tools/call", portfolioCall, {
        Authorization: `Bearer ${AGENT_KEY}`,
      }),
    );
    const body = await reply(called);

    expect(called.status).toBe(200);
    expect(body.result?.isError).not.toBe(true);
    expect(calls).toEqual([
      { url: `${BASE_URL}/api/projects`, authorization: `Bearer ${AGENT_KEY}` },
    ]);
  });

  it("refuses anyone without a working key, before any MCP work", async () => {
    const post = handler();
    for (const headers of [
      {},
      { Authorization: "Bearer bpk_revoked.secretsecretsecretsecret" },
      { Authorization: "Basic dXNlcjpwYXNz" },
      { Cookie: "__session=a-signed-in-browser-session-cookie" },
    ]) {
      const refused = await post(rpc("tools/list", undefined, headers));
      const body = await reply(refused);
      expect(refused.status).toBe(401);
      expect(refused.headers.get("WWW-Authenticate")).toContain(
        `resource_metadata="${BASE_URL}/.well-known/oauth-protected-resource/api/agent/mcp"`,
      );
      expect(body.error?.code).toBe(-32001);
      expect(body.error?.message).toContain("bpk_");
    }
  });

  it("keeps agent keys out while the record is closed to their owner", async () => {
    const refused = await handler({ recordOpen: false })(
      rpc("tools/list", undefined, { Authorization: `Bearer ${AGENT_KEY}` }),
    );
    expect(refused.status).toBe(403);
  });

  it("refuses a foreign browser origin, rate limits and bad bodies", async () => {
    const foreign = await handler()(
      rpc("tools/list", undefined, {
        Authorization: `Bearer ${AGENT_KEY}`,
        Origin: "https://evil.test",
      }),
    );
    expect(foreign.status).toBe(403);

    const limited = await createAgentMcpPostHandler({
      limitIp: async () => ({ allowed: false }),
    })(rpc("tools/list", undefined, { Authorization: `Bearer ${AGENT_KEY}` }));
    expect(limited.status).toBe(429);

    const keyLimited = await createAgentMcpPostHandler({
      limitIp: async () => ({ allowed: true }),
      authenticate: async () => keys.get(AGENT_KEY) ?? null,
      limit: async () => ({
        allowed: false,
        response: new Response(null, { status: 429 }),
      }),
    })(rpc("tools/list", undefined, { Authorization: `Bearer ${AGENT_KEY}` }));
    expect(keyLimited.status).toBe(429);

    const tooLarge = await handler()(
      new Request("https://buffaloprojects.com/api/agent/mcp", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${AGENT_KEY}`,
          "Content-Type": "application/json",
        },
        body: "x".repeat(300_001),
      }),
    );
    expect(tooLarge.status).toBe(413);

    const notJson = await handler()(
      new Request("https://buffaloprojects.com/api/agent/mcp", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${AGENT_KEY}`,
          "Content-Type": "text/plain",
        },
        body: "{}",
      }),
    );
    expect(notJson.status).toBe(415);

    const empty = await handler()(
      new Request("https://buffaloprojects.com/api/agent/mcp", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${AGENT_KEY}`,
          "Content-Type": "application/json",
        },
      }),
    );
    expect(empty.status).toBe(400);
  });

  it("answers GET and DELETE with 405, since it keeps no session", () => {
    const get = GET(new Request("https://buffaloprojects.com/api/agent/mcp"));
    expect(get.status).toBe(405);
    expect(get.headers.get("Allow")).toBe("POST");
    expect(
      DELETE(
        new Request("https://buffaloprojects.com/api/agent/mcp", {
          method: "DELETE",
          headers: { Origin: "https://evil.test" },
        }),
      ).status,
    ).toBe(403);
  });
});
