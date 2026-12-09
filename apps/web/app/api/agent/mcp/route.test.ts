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
interface ToolCall {
  name: string;
  arguments: {
    projectId?: string;
    events?: { clientId: string; kind: string; title: string }[];
  };
}
type RpcParams = typeof initialize | ToolCall;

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
    tools?: {
      name: string;
      inputSchema: {
        properties?: Record<string, { description?: string }>;
      };
    }[];
    isError?: boolean;
    content?: { type: string; text: string }[];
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
      "buffalo.funding",
    ]) {
      expect(names).toContain(name);
    }
    expect(names).toHaveLength(26);
  });

  it("serves an account key the record while it is open", async () => {
    const open = await toolNames(handler(), ACCOUNT_KEY);
    expect(open).toContain("buffalo.portfolio");
    // Nothing here reads the server's own disk.
    expect(open).not.toContain("buffalo.scan_repo");

    const closed = await toolNames(handler({ recordOpen: false }), ACCOUNT_KEY);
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

  it("walks a new agent from initialize to its first real task with no human help", async () => {
    const auth = { Authorization: `Bearer ${AGENT_KEY}` };
    const project = { id: "p1", name: "Koda" };
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const path = new URL(String(input)).pathname;
        if (path === "/api/projects") {
          return Response.json({
            projects: [{ project, state: {} }],
            people: {},
          });
        }
        if (path === "/api/projects/p1/brief") {
          return Response.json({ version: 2, markdown: "# Koda\nFree: repo" });
        }
        if (path === "/api/projects/p1/changes") {
          return Response.json({ changes: [], cursor: "c1", more: false });
        }
        if (path === "/api/projects/p1") {
          return Response.json({ project, openLoops: [] });
        }
        return Response.json(
          { error: "Project is unavailable" },
          { status: 404 },
        );
      }),
    );
    const post = handler();
    const text = (body: RpcReply) => body.result?.content?.[0]?.text ?? "";

    // 1. initialize: the instructions name the first three calls, in order.
    const init = await reply(await post(rpc("initialize", initialize, auth)));
    const instructions = init.result?.instructions ?? "";
    expect(instructions.indexOf("buffalo.portfolio")).toBeLessThan(
      instructions.indexOf("buffalo.project {"),
    );
    expect(instructions).toContain("briefVersion");

    // 2. tools/list: every id an agent must pass says where it comes from.
    const listed = await reply(await post(rpc("tools/list", undefined, auth)));
    for (const tool of listed.result?.tools ?? []) {
      for (const key of ["projectId", "loopId"]) {
        const property = tool.inputSchema.properties?.[key];
        if (property) {
          expect(property.description, `${tool.name}.${key}`).toBeTruthy();
        }
      }
    }

    // 3. The first call names the next one, with a real id.
    const portfolio = await reply(
      await post(rpc("tools/call", portfolioCall, auth)),
    );
    expect(JSON.parse(text(portfolio)).next).toContain(
      'buffalo.project { projectId: "p1" }',
    );

    // 4. The brief, with the version writes carry.
    const read = await reply(
      await post(
        rpc(
          "tools/call",
          { name: "buffalo.project", arguments: { projectId: "p1" } },
          auth,
        ),
      ),
    );
    expect(JSON.parse(text(read))).toMatchObject({
      briefVersion: 2,
      changesCursor: "c1",
    });

    // 5. A write without that version is turned away with the fix, not a stack.
    const write = await reply(
      await post(
        rpc(
          "tools/call",
          {
            name: "buffalo.record",
            arguments: {
              projectId: "p1",
              events: [
                { clientId: "n1", kind: "note", title: "Read the brief" },
              ],
            },
          },
          auth,
        ),
      ),
    );
    expect(text(write)).toContain("send its briefVersion");

    // 6. A wrong id says where the right ones are.
    const wrong = await reply(
      await post(
        rpc(
          "tools/call",
          { name: "buffalo.project", arguments: { projectId: "nope" } },
          auth,
        ),
      ),
    );
    expect(wrong.result?.isError).toBe(true);
    expect(text(wrong)).toContain("buffalo.portfolio");
  });

  it("tells an agent with no projects where they come from", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ projects: [], people: {} })),
    );
    const body = await reply(
      await handler()(
        rpc("tools/call", portfolioCall, {
          Authorization: `Bearer ${AGENT_KEY}`,
        }),
      ),
    );
    expect(body.result?.content?.[0]?.text).toContain(`${BASE_URL}/check`);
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
      expect(body.error?.message).toContain(
        `Add ${BASE_URL}/api/agent/mcp to your agent app`,
      );
    }
  });

  it("keeps agent keys out while the record is closed to their owner", async () => {
    const refused = await handler({ recordOpen: false })(
      rpc("tools/list", undefined, { Authorization: `Bearer ${AGENT_KEY}` }),
    );
    expect(refused.status).toBe(403);
    expect((await reply(refused)).error?.message).toContain(`${BASE_URL}/mcp`);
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
