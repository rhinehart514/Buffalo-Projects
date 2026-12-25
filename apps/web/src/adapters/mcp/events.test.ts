// @vitest-environment node

import type { JSONRPCRequest } from "@modelcontextprotocol/sdk/types.js";
import type { Auth } from "firebase-admin/auth";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import type { FirstSeenLedger } from "@/changes/firstSeen";
import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";
import type { ActorGrant } from "@/projectRecord/core";
import { buildLocalSearchIntent } from "@/search/publicSearch";
import { createFirestoreFixture } from "@/test/firestoreFixture";
import { signedInMcp } from "@/test/signedInMcp";
import { readNews } from "@/week/newsReader";

const MODERN = "2026-07-28";
const META = "io.modelcontextprotocol/";
const DAY_ONE = "2026-10-20T11:00:00.000Z";
const DAY_TWO = "2026-10-21T11:00:00.000Z";
const NOW = new Date(PUBLISHED_JOBS_SNAPSHOT.generatedAt);

const [role] = PUBLISHED_JOBS_SNAPSHOT.jobs.filter(
  (job) => job.id && /\bengineer\b/iu.test(job.title),
);

type Overrides = NonNullable<Parameters<typeof signedInMcp>[1]>;
type Params = NonNullable<JSONRPCRequest["params"]>;

const answerSchema = z.object({
  jsonrpc: z.literal("2.0"),
  id: z.union([z.string(), z.number(), z.null()]),
  result: z.looseObject({}).optional(),
  error: z
    .object({ code: z.number(), message: z.string(), data: z.unknown() })
    .partial({ data: true })
    .optional(),
});

let fixture = createFirestoreFixture();
let ledger: FirstSeenLedger;

const post = (
  message: { id?: number; method: string; params?: Params },
  headers: Record<string, string>,
  overrides: Overrides = {},
) =>
  signedInMcp(
    new Request("https://buffaloprojects.com/api/agent/mcp", {
      method: "POST",
      headers: {
        Accept: "application/json, text/event-stream",
        "Content-Type": "application/json",
        ...headers,
      },
      body: JSON.stringify({ jsonrpc: "2.0", ...message }),
    }),
    {
      readNews: (grant, query) =>
        readNews(
          fixture.db,
          // SAFETY: nothing read here touches sign-in.
          {} as Auth,
          grant.principalId,
          query,
          NOW,
          ledger,
        ),
      ...overrides,
    },
  );

/** One request as a 2026-07-28 client sends it. */
async function modern(
  method: string,
  params: Params = {},
  {
    headers = {},
    overrides,
  }: { headers?: Record<string, string>; overrides?: Overrides } = {},
) {
  const { data: name } = z.string().safeParse(params["name"]);
  const named: Record<string, string> = name ? { "Mcp-Name": name } : {};
  const response = await post(
    {
      id: 7,
      method,
      params: {
        ...params,
        _meta: {
          [`${META}protocolVersion`]: MODERN,
          [`${META}clientCapabilities`]: {},
          [`${META}clientInfo`]: { name: "test", version: "1" },
        },
      },
    },
    {
      "MCP-Protocol-Version": MODERN,
      "Mcp-Method": method,
      ...named,
      ...headers,
    },
    overrides,
  );
  return {
    status: response.status,
    ...answerSchema.parse(await response.json()),
  };
}

/** One request as a 2025-11-25 client sends it. */
async function older(method: string, params: Params = {}) {
  const response = await post(
    { id: 7, method, params },
    { "MCP-Protocol-Version": "2025-11-25" },
  );
  return { status: response.status, body: await response.text() };
}

const poll = (params: Params, options = {}) =>
  modern("events/poll", { name: "buffalo.match", ...params }, options);

function jobsSeen(updatedAt: string, ids: readonly string[]): FirstSeenLedger {
  return {
    updatedAt,
    jobs: Object.fromEntries(
      ids.map((id) => [id, { firstSeenAt: updatedAt, removedAt: null }]),
    ),
    events: {},
    liveness: {},
  };
}

beforeEach(() => {
  // The day the sample was read, so its jobs are still current.
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
  vi.stubEnv("BUFFALO_AGENT_ALERTS_ENABLED", "1");
  ledger = jobsSeen(DAY_ONE, []);
  fixture = createFirestoreFixture();
  for (const [uid, id] of [
    ["uid-test", "roles"],
    ["someone-else", "theirs"],
  ]) {
    fixture.seed(`builders/${uid}/savedSearches/${id}`, {
      query: "engineer",
      intent: buildLocalSearchIntent("engineer"),
      mode: "local",
      layers: ["job"],
      createdAt: "2026-10-01T00:00:00.000Z",
    });
  }
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("MCP events", () => {
  it("says what it speaks and what can wake an agent", async () => {
    const { result } = await modern("server/discover");
    expect(result).toMatchObject({
      resultType: "complete",
      supportedVersions: expect.arrayContaining([MODERN, "2025-11-25"]),
      capabilities: { extensions: { [`${META}events`]: {} } },
      cacheScope: "private",
    });
    const listed = await modern("events/list");
    expect(listed.result).toMatchObject({
      events: ["buffalo.match", "buffalo.saved", "buffalo.funding"].map(
        (name) => ({ name, delivery: ["poll"] }),
      ),
    });
  });

  it("starts from now, then tells a new match once on a kept cursor", async () => {
    const start = await poll({ arguments: { search: "roles" } });
    expect(start.result).toMatchObject({
      events: [],
      truncated: false,
      hasMore: false,
      nextPollMs: expect.any(Number),
    });

    ledger = jobsSeen(DAY_TWO, [role!.id!]);
    const since = {
      arguments: { search: "roles" },
      cursor: start.result!["cursor"],
    };
    const next = await poll(since);
    expect(next.result).toMatchObject({
      events: [
        {
          eventId: expect.any(String),
          name: "buffalo.match",
          timestamp: DAY_TWO,
          data: {
            title: role!.title,
            sourceUrl: expect.stringMatching(/^https?:\/\//u),
            searches: [{ id: "roles", query: "engineer" }],
          },
        },
      ],
    });
    // Asked again it is the same answer; the new cursor has nothing more.
    expect((await poll(since)).result).toEqual(next.result);
    expect(
      (await poll({ ...since, cursor: next.result!["cursor"] })).result,
    ).toMatchObject({ events: [], truncated: false });
  });

  it("knows no one else's search, nor one since removed", async () => {
    for (const search of ["theirs", "removed"]) {
      expect((await poll({ arguments: { search } })).error).toMatchObject({
        code: -32023,
      });
    }
  });

  it("says a cursor it can't read may have skipped something", async () => {
    expect((await poll({ cursor: "nonsense" })).result).toMatchObject({
      events: [],
      truncated: true,
    });
  });

  it("refuses what it doesn't do: unknown events, bad arguments, callbacks and streams", async () => {
    const code = async (method: string, params: Params) =>
      (await modern(method, params)).error?.code;
    expect(await code("events/poll", { name: "buffalo.other" })).toBe(-32023);
    expect(
      await code("events/poll", { name: "buffalo.match", maxEvents: 0 }),
    ).toBe(-32602);
    for (const method of ["events/subscribe", "events/stream"]) {
      expect(await code(method, { name: "buffalo.match" })).toBe(-32026);
    }
  });

  it("answers only a live key that may read", async () => {
    const revoked = await signedInMcp(
      new Request("https://buffaloprojects.com/api/agent/mcp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      }),
      { authenticate: async () => null },
    );
    expect(revoked.status).toBe(401);

    const read = vi.fn();
    const recordOnly: ActorGrant = {
      actor: { kind: "agent", keyId: "k", holderId: "uid-test", label: "K" },
      principalId: "uid-test",
      scopes: ["record"],
      projectIds: null,
    };
    const refused = await poll(
      {},
      {
        overrides: { authenticate: async () => recordOnly, readNews: read },
      },
    );
    expect(refused.error).toMatchObject({ code: -32024 });
    expect(read).not.toHaveBeenCalled();
  });

  it("keeps why a read failed to itself", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const failed = await poll(
      {},
      {
        overrides: {
          readNews: async () => {
            throw new Error("secret detail");
          },
        },
      },
    );
    expect(failed.error).toMatchObject({ code: -32603 });
    expect(JSON.stringify(failed)).not.toContain("secret detail");
  });
});

describe("a 2026-07-28 client", () => {
  it("still lists and calls tools, and is told of an unknown method", async () => {
    const { result } = await modern("tools/list");
    expect(result).toMatchObject({
      resultType: "complete",
      ttlMs: expect.any(Number),
      tools: expect.arrayContaining([
        expect.objectContaining({ name: "buffalo.week" }),
      ]),
    });
    const called = await modern("tools/call", {
      name: "no_such_tool",
      arguments: {},
    });
    expect(called.status).toBe(200);
    expect(await modern("no/such")).toMatchObject({
      status: 404,
      error: { code: -32601 },
    });
  });

  it("is refused when its headers and its body disagree", async () => {
    for (const headers of [
      { "Mcp-Method": "tools/list" },
      { "Mcp-Name": "buffalo.saved" },
    ]) {
      expect(await poll({}, { headers })).toMatchObject({
        status: 400,
        error: { code: -32020 },
      });
    }
  });

  it("is told which versions work when it names another", async () => {
    const response = await post(
      {
        id: 7,
        method: "tools/list",
        params: { _meta: { [`${META}protocolVersion`]: "2030-01-01" } },
      },
      { "MCP-Protocol-Version": "2030-01-01", "Mcp-Method": "tools/list" },
    );
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({
      error: {
        code: -32022,
        data: {
          requested: "2030-01-01",
          supported: expect.arrayContaining([MODERN]),
        },
      },
    });
  });

  it("gets no answer to a notification", async () => {
    const response = await post(
      {
        method: "notifications/cancelled",
        params: {
          _meta: {
            [`${META}protocolVersion`]: MODERN,
            [`${META}clientCapabilities`]: {},
          },
        },
      },
      {
        "MCP-Protocol-Version": MODERN,
        "Mcp-Method": "notifications/cancelled",
      },
    );
    expect(response.status).toBe(202);
    expect(await response.text()).toBe("");
  });
});

describe("the gate", () => {
  const initialize = {
    protocolVersion: "2025-11-25",
    capabilities: {},
    clientInfo: { name: "test", version: "1" },
  };

  it("changes nothing for an older client but buffalo.week's cursor", async () => {
    const read = async () => ({
      hello: await older("initialize", initialize),
      events: await older("events/list"),
      tools: await older("tools/list"),
    });
    const on = await read();
    vi.stubEnv("BUFFALO_AGENT_ALERTS_ENABLED", "");
    const off = await read();
    expect(on.hello).toEqual(off.hello);
    expect(on.hello.body).not.toContain(`${META}events`);
    expect(on.events).toEqual(off.events);
    expect(on.events.body).toContain("-32601");

    const toolsSchema = z.object({
      result: z.object({
        tools: z.array(
          z.looseObject({
            name: z.string(),
            inputSchema: z.looseObject({
              properties: z.record(z.string(), z.unknown()).optional(),
            }),
          }),
        ),
      }),
    });
    const tools = ({ body }: { body: string }) =>
      toolsSchema.parse(JSON.parse(/^data: (.*)$/mu.exec(body)?.[1] ?? body))
        .result.tools;
    const others = (listed: ReturnType<typeof tools>) =>
      listed.filter(({ name }) => name !== "buffalo.week");
    const cursor = (listed: ReturnType<typeof tools>) =>
      listed.find(({ name }) => name === "buffalo.week")?.inputSchema
        .properties?.["cursor"];
    expect(others(tools(on.tools))).toEqual(others(tools(off.tools)));
    expect(cursor(tools(on.tools))).toBeDefined();
    expect(cursor(tools(off.tools))).toBeUndefined();
  });

  it("while off, turns a 2026-07-28 client away as before and reads nothing", async () => {
    vi.stubEnv("BUFFALO_AGENT_ALERTS_ENABLED", "");
    const read = vi.fn();
    for (const method of ["server/discover", "events/list", "events/poll"]) {
      expect(
        await modern(
          method,
          { name: "buffalo.match" },
          { overrides: { readNews: read } },
        ),
      ).toMatchObject({
        status: 400,
        error: {
          code: -32000,
          message: expect.stringContaining("Unsupported protocol version"),
        },
      });
    }
    expect(read).not.toHaveBeenCalled();
  });
});
