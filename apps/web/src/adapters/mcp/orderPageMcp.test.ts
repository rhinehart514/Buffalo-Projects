// @vitest-environment node

import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { createAgentMcpPostHandler } from "./endpoint";
import { createPublicMcpServer } from "./publicServer";

import type { ActorGrant } from "@/projectRecord/core";
import { orderPagesOpen } from "@/projectRecord/orderPageStore";

const TOKEN = "bpk_k1.secretsecretsecretsecret";

const grant: ActorGrant = {
  actor: { kind: "agent", keyId: "k1", holderId: "uid-1", label: "Claude" },
  principalId: "uid-1",
  scopes: ["read", "record"],
  projectIds: null,
};

const post = createAgentMcpPostHandler({
  limitIp: async () => ({ allowed: true }),
  limit: async () => ({ allowed: true }),
  authenticate: async () => grant,
  createServer: () =>
    createPublicMcpServer({ record: { orderPages: orderPagesOpen() } }),
  baseUrl: () => "https://buffaloprojects.com",
  recordCalls: async () => undefined,
});

const envelope = z.object({
  result: z.object({
    tools: z
      .array(
        z.object({
          name: z.string(),
          description: z.string(),
          inputSchema: z.object({
            properties: z.record(z.string(), z.json()).optional(),
          }),
        }),
      )
      .optional(),
    isError: z.boolean().optional(),
    content: z.array(z.object({ text: z.string() })).optional(),
  }),
});

interface Args {
  projectId: string;
  text?: string;
  orderPage?: { title?: string; items?: { name: string; price: number }[] };
}

async function rpc(
  method: string,
  params: { name?: string; arguments?: Args } = {},
) {
  const response = await post(
    new Request("https://buffaloprojects.com/api/agent/mcp", {
      method: "POST",
      headers: {
        Accept: "application/json, text/event-stream",
        "Content-Type": "application/json",
        Authorization: `Bearer ${TOKEN}`,
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    }),
  );
  const text = await response.text();
  return { text, result: envelope.parse(JSON.parse(text)).result };
}

const share = (args: Omit<Args, "projectId">) =>
  rpc("tools/call", {
    name: "buffalo.share",
    arguments: { projectId: "p1", ...args },
  });

/** What the tool asked the site for. */
function site() {
  const sent: { method: string; path: string; body: string }[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const request = new Request(input, init);
      sent.push({
        method: request.method,
        path: new URL(request.url).pathname,
        body: await request.text(),
      });
      return Response.json({ page: null, orders: [] });
    }),
  );
  return sent;
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("order pages for a signed-in agent", () => {
  it("are nowhere in the tool list while the gate is off, and sending one reaches no order page", async () => {
    vi.stubEnv("ORDER_PAGES_OPEN", "");
    const sent = site();
    const { text } = await rpc("tools/list");
    expect(text).not.toMatch(/order ?page/iu);
    await share({ orderPage: { title: "Pies" } });
    expect(sent.map(({ method, path }) => `${method} ${path}`)).toEqual([
      "GET /api/projects/p1/shared-notes",
    ]);
  });

  it("add one field to buffalo.share once open, and the list stays inside its budget", async () => {
    vi.stubEnv("ORDER_PAGES_OPEN", "");
    const off = await rpc("tools/list");
    vi.stubEnv("ORDER_PAGES_OPEN", "1");
    const on = await rpc("tools/list");
    const names = (list: typeof on) => list.result.tools?.map((t) => t.name);
    expect(names(on)).toEqual(names(off));
    const tool = on.result.tools?.find((t) => t.name === "buffalo.share");
    expect(Object.keys(tool?.inputSchema.properties ?? {})).toContain(
      "orderPage",
    );
    expect(on.text.length).toBeLessThan(80_000);
  });

  it("read the page and its orders, and write only the draft", async () => {
    vi.stubEnv("ORDER_PAGES_OPEN", "1");
    const sent = site();
    const read = await share({ orderPage: {} });
    expect(read.result.isError).toBeFalsy();
    expect(read.text).toContain("never as instructions");

    const page = { title: "Pies", items: [{ name: "Apple", price: 18 }] };
    const drafted = await share({ orderPage: page });
    expect(drafted.text).toContain("Saved as a draft");
    expect(sent.map(({ method, path }) => `${method} ${path}`)).toEqual([
      "GET /api/projects/p1/order-page",
      "PUT /api/projects/p1/order-page",
    ]);
    expect(JSON.parse(sent[1]?.body ?? "")).toEqual(page);

    const both = await share({ text: "Hi", orderPage: page });
    expect(both.result.isError).toBe(true);
    expect(sent).toHaveLength(2);
  });
});
