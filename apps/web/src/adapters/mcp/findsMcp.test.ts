// @vitest-environment node

import type { JSONRPCRequest } from "@modelcontextprotocol/sdk/types.js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { describePublicMcp } from "./manifest";
import { createPublicMcpServer } from "./publicServer";
import { PUBLIC_MCP_TOOLS } from "./serverCard";

import type { PublicFinds } from "@/inbox/findsRuntime";
import { createInboxStore } from "@/inbox/store";
import { createFirestoreFixture } from "@/test/firestoreFixture";
import { signedInMcp } from "@/test/signedInMcp";

const FUND_URL = "https://fund.example.org/apply";

function finds(over: Partial<PublicFinds> = {}): PublicFinds {
  return {
    limit: async () => null,
    limitAll: async () => null,
    listed: async () => [],
    readPage: async () => ({
      ok: true,
      url: FUND_URL,
      title: "Lakeside Seed Fund",
      markdown: "A grant.",
    }),
    store: createInboxStore(createFirestoreFixture().db),
    jev: null,
    published: () => [],
    now: () => new Date("2026-10-16T12:00:00Z"),
    ...over,
  };
}

async function rpc(
  method: string,
  params: JSONRPCRequest["params"],
  options?: PublicFinds,
) {
  const response = await signedInMcp(
    new Request("https://buffaloprojects.com/mcp", {
      method: "POST",
      headers: {
        Accept: "application/json, text/event-stream",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    }),
    options
      ? { createServer: () => createPublicMcpServer({ finds: options }) }
      : {},
  );
  expect(response.status).toBe(200);
  const text = await response.text();
  const data = /^data: (.*)$/m.exec(text)?.[1] ?? text;
  return JSON.parse(data).result;
}

const call = (over: Partial<PublicFinds>, args: Record<string, string>) =>
  rpc("tools/call", { name: "share_find", arguments: args }, finds(over));

const names = async (): Promise<string[]> =>
  (await rpc("tools/list", {})).tools.map(
    (tool: { name: string }) => tool.name,
  );

beforeEach(() => vi.stubEnv("BUFFALO_FINDS_ENABLED", "1"));
afterEach(() => vi.unstubAllEnvs());

describe("share_find", () => {
  it("is listed on /mcp only while its own gate is on", async () => {
    vi.stubEnv("BUFFALO_INBOX_ENABLED", "1");
    vi.stubEnv("BUFFALO_FINDS_ENABLED", "");
    expect(await names()).not.toContain("share_find");
    expect(PUBLIC_MCP_TOOLS).not.toContain("share_find");

    vi.stubEnv("BUFFALO_INBOX_ENABLED", "");
    vi.stubEnv("BUFFALO_FINDS_ENABLED", "1");
    expect(await names()).toContain("share_find");
  });

  it("queues a page over the protocol", async () => {
    const store = createInboxStore(createFirestoreFixture().db);
    const result = await call({ store }, { url: FUND_URL, kind: "funding" });
    expect(result.isError).toBeFalsy();
    expect(result.structuredContent).toEqual({
      status: "queued",
      message: expect.stringContaining("a person to check"),
      listings: [],
    });
    const [message] = await store.listOpen();
    // Signed in or not, who shared it is never stored.
    expect(JSON.stringify(message)).not.toMatch(/uid-test|"test"/);
  });

  it("names the listing we already have", async () => {
    const listing = { name: "Seed Fund", url: "https://buffaloprojects.com/f" };
    const result = await call(
      { listed: async () => [{ ...listing, sources: [FUND_URL] }] },
      { url: FUND_URL, kind: "funding" },
    );
    expect(result.structuredContent).toMatchObject({
      status: "already_listed",
      listings: [listing],
    });
  });

  it("stops a caller over budget before anything is read", async () => {
    const listed = vi.fn(async () => []);
    const result = await call(
      { limit: async () => new Response(null, { status: 429 }), listed },
      { url: FUND_URL, kind: "funding" },
    );
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain("Try again in an hour");
    expect(listed).not.toHaveBeenCalled();
  });

  it("rejects kinds we don't take and says so when the queue is down", async () => {
    expect((await call({}, { url: FUND_URL, kind: "person" })).isError).toBe(
      true,
    );
    const down = await call(
      {
        listed: async () => {
          throw new Error("secret detail");
        },
      },
      { url: FUND_URL, kind: "funding" },
    );
    expect(down.isError).toBe(true);
    expect(JSON.stringify(down)).not.toContain("secret detail");
  });

  it("may enter the public manifest: it only queues for review", async () => {
    const manifest = await describePublicMcp(() =>
      createPublicMcpServer({ finds: finds() }),
    );
    expect(manifest.tools.map(({ name }) => name)).toContain("share_find");
  });
});
