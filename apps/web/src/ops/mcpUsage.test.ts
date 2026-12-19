import { afterEach, describe, expect, it, vi } from "vitest";

import {
  answeredToolCalls,
  countResults,
  describeMcpMessages,
  hashMcpCaller,
  logAccountStep,
  logMcpRefusal,
  logMcpUsage,
  MCP_USAGE_LOG_PREFIX,
  mcpUsageVia,
  type AnsweredToolCall,
} from "./mcpUsage";

describe("mcpUsageVia", () => {
  it("keeps a listing slug and drops anything else", () => {
    expect(mcpUsageVia("https://buffaloprojects.com/mcp?via=registry")).toBe(
      "registry",
    );
    expect(mcpUsageVia("https://buffaloprojects.com/mcp?via=Claude")).toBe(
      "claude",
    );
    expect(mcpUsageVia("https://buffaloprojects.com/mcp")).toBeNull();
    expect(
      mcpUsageVia("https://buffaloprojects.com/mcp?via=<script>"),
    ).toBeNull();
    expect(
      mcpUsageVia(`https://buffaloprojects.com/mcp?via=${"a".repeat(41)}`),
    ).toBeNull();
  });
});

const context = {
  endpoint: "/mcp",
  userAgent: "codex-mcp-client/0.164.0",
  caller: "abc123abc123",
  firstParty: null,
  via: null,
};

describe("describeMcpMessages", () => {
  it("records the client on initialize and the tool on tools/call", () => {
    expect(
      describeMcpMessages(
        JSON.stringify([
          {
            jsonrpc: "2.0",
            id: 1,
            method: "initialize",
            params: { clientInfo: { name: "openai-mcp", version: "1.0.0" } },
          },
          {
            jsonrpc: "2.0",
            id: 2,
            method: "tools/call",
            params: { name: "search_jobs", arguments: { query: "nurse" } },
          },
        ]),
        context,
      ),
    ).toEqual([
      {
        ...context,
        method: "initialize",
        tool: null,
        client: "openai-mcp",
        clientVersion: "1.0.0",
      },
      {
        ...context,
        method: "tools/call",
        tool: "search_jobs",
        client: null,
        clientVersion: null,
      },
    ]);
  });

  it("skips notifications, responses and non-objects", () => {
    expect(
      describeMcpMessages(
        JSON.stringify([
          { jsonrpc: "2.0", method: "notifications/initialized" },
          { jsonrpc: "2.0", id: 3, result: {} },
          "nonsense",
        ]),
        context,
      ),
    ).toEqual([]);
    expect(describeMcpMessages("{", context)).toEqual([]);
  });

  it("never carries tool arguments", () => {
    const [event] = describeMcpMessages(
      JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: { name: "search_jobs", arguments: { query: "secret" } },
      }),
      context,
    );
    expect(JSON.stringify(event)).not.toContain("secret");
  });
});

describe("hashMcpCaller", () => {
  it("is stable for one caller, distinct across callers, and hides the address", () => {
    const a = hashMcpCaller("ip:203.0.113.0/24", "salt");
    expect(a).toBe(hashMcpCaller("ip:203.0.113.0/24", "salt"));
    expect(a).not.toBe(hashMcpCaller("ip:198.51.100.0/24", "salt"));
    expect(a).toMatch(/^[0-9a-f]{12}$/u);
  });
});

describe("logMcpUsage", () => {
  afterEach(() => vi.restoreAllMocks());

  it("logs one prefixed line per request and leaves the body readable", async () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    const request = new Request("https://buffaloprojects.com/mcp", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "user-agent": "openai-mcp/1.0.0",
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
    });
    await logMcpUsage(request, "/mcp");
    expect(info).toHaveBeenCalledTimes(1);
    expect(info.mock.calls[0]?.[0]).toBe(MCP_USAGE_LOG_PREFIX);
    expect(JSON.parse(String(info.mock.calls[0]?.[1]))).toMatchObject({
      endpoint: "/mcp",
      method: "tools/list",
      userAgent: "openai-mcp/1.0.0",
    });
    await expect(request.json()).resolves.toMatchObject({
      method: "tools/list",
    });
  });

  it("labels our own tools by the first-party header", async () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    const request = new Request("https://buffaloprojects.com/mcp", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-buffalo-client": "buffalo-slack-jobs",
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
    });
    await logMcpUsage(request, "/mcp");
    expect(JSON.parse(String(info.mock.calls[0]?.[1]))).toMatchObject({
      firstParty: "buffalo-slack-jobs",
    });
  });

  it("credits the listing named in ?via=", async () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    const request = new Request(
      "https://buffaloprojects.com/mcp?via=registry",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
      },
    );
    await logMcpUsage(request, "/mcp");
    expect(JSON.parse(String(info.mock.calls[0]?.[1]))).toMatchObject({
      via: "registry",
    });
  });

  it("does not throw on an unparseable body", async () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    const request = new Request("https://buffaloprojects.com/mcp", {
      method: "POST",
      body: "{",
    });
    await expect(logMcpUsage(request, "/mcp")).resolves.toBeUndefined();
    expect(info).not.toHaveBeenCalled();
  });
});

describe("what a call came to", () => {
  const body = JSON.stringify([
    {
      jsonrpc: "2.0",
      id: 1,
      method: "tools/call",
      params: { name: "search_jobs", arguments: { query: "welder" } },
    },
    {
      jsonrpc: "2.0",
      id: 2,
      method: "tools/call",
      params: { name: "get_job", arguments: { id: "gone" } },
    },
    { jsonrpc: "2.0", id: 3, method: "tools/list" },
  ]);
  const answer = JSON.stringify([
    {
      jsonrpc: "2.0",
      id: 1,
      result: {
        structuredContent: {
          jobs: [{}, {}],
          pagination: { totalMatching: 14 },
        },
      },
    },
    { jsonrpc: "2.0", id: 2, result: { isError: true } },
    { jsonrpc: "2.0", id: 3, result: { tools: [] } },
  ]);

  it("puts ok and the result count on tool calls only, never the arguments", () => {
    const events = describeMcpMessages(
      body,
      { ...context, account: "acct", ms: 40 },
      answer,
    );
    expect(
      events.map(({ tool, ok, results }) => ({ tool, ok, results })),
    ).toEqual([
      { tool: "search_jobs", ok: true, results: 14 },
      { tool: "get_job", ok: false, results: null },
      { tool: null, ok: undefined, results: undefined },
    ]);
    expect(events.every((event) => event.account === "acct")).toBe(true);
    expect(JSON.stringify(events)).not.toContain("welder");
  });

  it("counts a stated total first, then the first list, else nothing", () => {
    const counted = (structured: AnsweredToolCall["structured"]) =>
      countResults({ ok: true, structured });
    expect(counted({ programs: [{}], total: 0 })).toBe(0);
    expect(counted({ query: "x", results: [{}, {}, {}] })).toBe(3);
    expect(counted({ job: { title: "Welder" } })).toBeNull();
    expect(counted(undefined)).toBeNull();
    expect(countResults({ ok: false, structured: { total: 4 } })).toBeNull();
  });

  it("matches each tool call to its answer", () => {
    expect(answeredToolCalls(body, answer)).toMatchObject([
      { tool: "search_jobs", ok: true },
      { tool: "get_job", ok: false },
    ]);
  });
});

describe("refusals and account steps", () => {
  afterEach(() => vi.restoreAllMocks());

  it("logs why a call was turned away, without reading its body", () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    logMcpRefusal(
      new Request("https://buffaloprojects.com/mcp?via=registry", {
        method: "POST",
        body: JSON.stringify({ method: "tools/call" }),
      }),
      "/mcp",
      "no-key",
    );
    expect(JSON.parse(String(info.mock.calls[0]?.[1]))).toMatchObject({
      method: "refused",
      reason: "no-key",
      via: "registry",
      tool: null,
    });
  });

  it("logs an account step under the same hash as the account's calls", () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    logAccountStep("keyCreated", "uid-1", "app");
    logAccountStep("created", "uid-1");
    const [key, made] = info.mock.calls.map((call) => String(call[1]));
    expect(JSON.parse(key ?? "")).toMatchObject({
      method: "account/key-created",
      how: "app",
    });
    expect(JSON.parse(made ?? "")).toMatchObject({
      method: "account/created",
      how: null,
    });
    const account = /"account":"[0-9a-f]{12}"/u.exec(key ?? "")?.[0];
    expect(account).toBeDefined();
    expect(made).toContain(account);
    expect(`${key}${made}`).not.toContain("uid-1");
  });
});
