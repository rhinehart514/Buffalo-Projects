import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { HANDOFF_TOOL_NAMES } from "./handoffTools.js";
import type { Json } from "./hosted.js";
import { createProjectRecordMcpServer } from "./servers.js";

const KEY = "bpk_koda01.secretsecretsecretsecret";

beforeEach(() => {
  vi.stubEnv("BUFFALO_TOKEN", KEY);
  vi.stubEnv("BUFFALO_API_URL", "https://buffaloprojects.com");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

async function withClient<T>(run: (client: Client) => Promise<T>): Promise<T> {
  const [clientTransport, serverTransport] =
    InMemoryTransport.createLinkedPair();
  const server = createProjectRecordMcpServer();
  const client = new Client({
    name: "handoff-protocol-test",
    version: "0.0.0",
  });
  try {
    await Promise.all([
      server.connect(serverTransport),
      client.connect(clientTransport),
    ]);
    return await run(client);
  } finally {
    await Promise.all([client.close(), server.close()]);
  }
}

interface Seen {
  method: string;
  path: string;
  auth: string | null;
  body: unknown;
}

function recordFetch(answer: Json = { handoff: { id: "h1" } }) {
  const seen: Seen[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const request = new Request(input, init);
      const url = new URL(request.url);
      seen.push({
        method: request.method,
        path: `${url.pathname}${url.search}`,
        auth: request.headers.get("authorization"),
        body: request.body ? await request.json() : null,
      });
      return Response.json(answer);
    }),
  );
  return seen;
}

describe("handoff tools", () => {
  it("list three tools with honest annotations and the A2A states", async () => {
    const tools = await withClient(
      async (client) => (await client.listTools()).tools,
    );
    const handoff = tools.filter((tool) =>
      (HANDOFF_TOOL_NAMES as readonly string[]).includes(tool.name),
    );
    expect(handoff.map((tool) => tool.name).sort()).toEqual(
      [...HANDOFF_TOOL_NAMES].sort(),
    );
    const byName = new Map(handoff.map((tool) => [tool.name, tool]));
    expect(byName.get("buffalo.handoffs")?.annotations).toMatchObject({
      readOnlyHint: true,
    });
    expect(byName.get("buffalo.handoff")?.annotations).toMatchObject({
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
    });
    expect(byName.get("buffalo.handoff_state")?.annotations).toMatchObject({
      readOnlyHint: false,
      destructiveHint: false,
    });
    expect(byName.get("buffalo.handoffs")?.description).toContain(
      "input-required",
    );
    expect(byName.get("buffalo.handoff_state")?.description).toMatch(
      /only a person marks it completed/u,
    );
    const states = JSON.stringify(
      byName.get("buffalo.handoff_state")?.inputSchema,
    );
    for (const state of [
      "working",
      "input-required",
      "completed",
      "failed",
      "canceled",
    ]) {
      expect(states).toContain(`"${state}"`);
    }
    expect(states).not.toContain('"submitted"');
  });

  it("read what waits on this key, or one project's handoffs", async () => {
    const seen = recordFetch({ waiting: [], counts: {}, total: 0, asked: [] });
    await withClient(async (client) => {
      await client.callTool({ name: "buffalo.handoffs", arguments: {} });
      await client.callTool({
        name: "buffalo.handoffs",
        arguments: { projectId: "p1", all: true },
      });
    });
    expect(seen.map(({ method, path, auth }) => [method, path, auth])).toEqual([
      ["GET", "/api/handoffs", `Bearer ${KEY}`],
      ["GET", "/api/projects/p1/handoffs?state=all", `Bearer ${KEY}`],
    ]);
  });

  it("hand off work with this key and a clientId", async () => {
    const seen = recordFetch();
    const result = await withClient((client) =>
      client.callTool({
        name: "buffalo.handoff",
        arguments: {
          projectId: "p1",
          clientId: "run-9",
          ask: "Send the launch email",
          to: { kind: "person", id: "ana" },
          needsPerson: true,
        },
      }),
    );
    expect(result.isError).toBeFalsy();
    expect(seen).toEqual([
      {
        method: "POST",
        path: "/api/projects/p1/handoffs",
        auth: `Bearer ${KEY}`,
        body: {
          clientId: "run-9",
          ask: "Send the launch email",
          to: { kind: "person", id: "ana" },
          needsPerson: true,
        },
      },
    ]);
  });

  it("move a handoff with a message and links", async () => {
    const seen = recordFetch();
    await withClient((client) =>
      client.callTool({
        name: "buffalo.handoff_state",
        arguments: {
          projectId: "p1",
          handoffId: "h1",
          state: "input-required",
          message: "Draft ready to send",
          artifacts: [{ url: "https://example.com/draft" }],
        },
      }),
    );
    expect(seen).toEqual([
      {
        method: "PATCH",
        path: "/api/projects/p1/handoffs/h1",
        auth: `Bearer ${KEY}`,
        body: {
          state: "input-required",
          message: "Draft ready to send",
          artifacts: [{ url: "https://example.com/draft" }],
        },
      },
    ]);
  });

  it("refuse a move back to submitted before anything leaves the machine", async () => {
    const seen = recordFetch();
    const result = await withClient((client) =>
      client.callTool({
        name: "buffalo.handoff_state",
        arguments: { projectId: "p1", handoffId: "h1", state: "submitted" },
      }),
    );
    expect(result.isError).toBe(true);
    expect(seen).toEqual([]);
  });

  it("pass the record's refusal back to the agent", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json(
          {
            error:
              "This needs a person's consent, so only a person marks it done. Move it to input-required (needs a person) with what is ready",
            code: "forbidden",
          },
          { status: 403 },
        ),
      ),
    );
    const result = await withClient((client) =>
      client.callTool({
        name: "buffalo.handoff_state",
        arguments: { projectId: "p1", handoffId: "h1", state: "completed" },
      }),
    );
    expect(result.isError).toBe(true);
    expect(JSON.stringify(result.content)).toContain("needs a person");
  });
});
