// @vitest-environment node

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import {
  accountAnswer,
  accountSummary,
  nowAnswer,
} from "buffalo-projects-mcp/servers";
import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { createPublicMcpServer } from "@/adapters/mcp/publicServer";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

async function withClient<T>(run: (client: Client) => Promise<T>): Promise<T> {
  const [clientTransport, serverTransport] =
    InMemoryTransport.createLinkedPair();
  const server = createPublicMcpServer({ record: true });
  const client = new Client({ name: "preview-test", version: "0.0.0" });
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

const blocksSchema = z.array(z.object({ text: z.string() }));

/** Answers the project read; fails the test on anything that would write. */
function stubRecord() {
  const sent: { method: string; path: string }[] = [];
  vi.stubEnv("BUFFALO_TOKEN", "bpk_koda01.secretsecretsecretsecret");
  vi.stubEnv("BUFFALO_API_URL", "https://buffaloprojects.com");
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const request = new Request(input, init);
      const path = new URL(request.url).pathname;
      sent.push({ method: request.method, path });
      if (request.method === "GET" && path === "/api/projects/p1") {
        return Response.json({
          project: { id: "p1", name: "Koda" },
          people: { u1: { name: "Ana Ruiz" }, u2: { name: "Bo Chen" } },
        });
      }
      if (request.method === "GET" && path === "/api/handoffs") {
        return Response.json({ waiting: [] });
      }
      return Response.json({ error: "unexpected" }, { status: 500 });
    }),
  );
  return sent;
}

describe("tool annotations", () => {
  it("state every hint on every tool, so no client has to assume the worst", async () => {
    const tools = await withClient(
      async (client) => (await client.listTools()).tools,
    );
    for (const { name, annotations } of tools) {
      expect(annotations, name).toEqual({
        readOnlyHint: expect.any(Boolean),
        destructiveHint: false,
        idempotentHint: expect.any(Boolean),
        openWorldHint: expect.any(Boolean),
      });
    }
  });
});

describe("preview on every write", () => {
  it("is offered by every buffalo tool that writes and by none that only reads", async () => {
    const tools = await withClient(async (client) =>
      (await client.listTools()).tools.filter((tool) =>
        tool.name.startsWith("buffalo."),
      ),
    );
    const offers = (tool: (typeof tools)[number]) =>
      Object.hasOwn(tool.inputSchema.properties ?? {}, "preview");
    const writes = tools.filter(
      (tool) => tool.annotations?.readOnlyHint === false,
    );
    expect(writes.length).toBeGreaterThan(5);
    expect(writes.filter((tool) => !offers(tool)).map((t) => t.name)).toEqual(
      [],
    );
    expect(
      tools
        .filter((tool) => tool.annotations?.readOnlyHint === true)
        .filter(offers)
        .map((tool) => tool.name),
    ).toEqual([]);
  });

  it("says what a record would send and who would see it, and writes nothing", async () => {
    const sent = stubRecord();
    const events = [{ clientId: "run-1", kind: "note", title: "Shipped it" }];
    const result = await withClient((client) =>
      client.callTool({
        name: "buffalo.record",
        arguments: { projectId: "p1", events, preview: true },
      }),
    );
    expect(result.isError).not.toBe(true);
    const blocks = blocksSchema.parse(result.content);
    expect(blocks[0]!.text).toBe(
      "Preview only, nothing was written. buffalo.record would send what is in `would`. Seen by: On Koda: Ana Ruiz, Bo Chen, and their agents. Attributed to this key. Nothing here is public. Call again without preview to write it.",
    );
    expect(JSON.parse(blocks.at(-1)!.text)).toMatchObject({
      preview: true,
      wrote: false,
      tool: "buffalo.record",
      would: { projectId: "p1", events },
    });
    expect(sent.filter((request) => request.method !== "GET")).toEqual([]);
  });

  it("refuses input the real call would refuse, still writing nothing", async () => {
    const sent = stubRecord();
    const result = await withClient((client) =>
      client.callTool({
        name: "buffalo.update",
        arguments: { projectId: "p1", nmae: "Typo", preview: true },
      }),
    );
    expect(result.isError).toBe(true);
    expect(blocksSchema.parse(result.content)[0]!.text).toMatch(
      /validation|would be refused/iu,
    );
    expect(sent.filter((request) => request.method !== "GET")).toEqual([]);
  });
});

describe("buffalo.account", () => {
  it("counts what is held, names where to read and change it, and says what the key can't read", () => {
    const answer = accountAnswer({
      site: "https://buffaloprojects.com",
      portfolio: { projects: [{}, {}] },
      teams: { teams: [{}] },
      handoffs: {
        waiting: [{}],
        forYourPerson: [{}],
        asked: [],
        delivered: [{}, {}, {}],
      },
      week: null,
      agents: {
        agents: [
          {
            name: "Claude Code",
            via: "sign-in",
            scopes: ["read", "record"],
            lastUsedAt: "2026-12-17T00:00:00.000Z",
            you: true,
          },
        ],
        // As GET /api/agents answers it: a view, not a bare list.
        calls: {
          calls: [{}, {}],
          hours: null,
          hoursCapped: false,
          hourAt: "2026-12-17T00:00:00.000Z",
          at: "2026-12-17T00:00:00.000Z",
        },
      },
      person: {
        profile: {
          name: "Ana Reyes",
          handle: "ana",
          line: "Building Koda",
          page: "https://buffaloprojects.com/b/ana",
        },
        going: [{}],
        went: [{}, {}],
        interests: [{}],
      },
    });
    expect(answer.you?.handle).toBe("ana");
    expect(accountSummary(answer).split("\n")[0]).toBe(
      "Your person here: Ana Reyes (@ana). Building Koda",
    );
    expect(answer.holds.map((held) => [held.count, held.read])).toEqual([
      [2, "buffalo.project"],
      [1, "buffalo.team"],
      [2, "buffalo.handoffs"],
      [0, "buffalo.handoffs"],
      [3, "buffalo.handoffs"],
      [3, "buffalo.now"],
      [1, "buffalo.now"],
      [2, "buffalo.project { agents: true }"],
    ]);
    expect(answer.notRead).toEqual(["their week"]);
    // A key that reaches some projects only is told what it didn't read,
    // and what it didn't read is never counted as none.
    const unread = accountAnswer({
      site: "https://buffaloprojects.com",
      portfolio: null,
      teams: null,
      handoffs: null,
      week: null,
      agents: null,
    });
    expect(unread.notRead).toContain("their profile, nights and interests");
    expect(unread.agents).toBeNull();
    expect(accountSummary(unread)).not.toContain("connected agent");
    expect(answer.agents).toEqual([
      {
        name: "Claude Code",
        via: "sign-in",
        may: ["read", "record"],
        lastUsedAt: "2026-12-17T00:00:00.000Z",
        you: true,
      },
    ]);
    expect(answer.publicly).toMatch(/^Nothing about a person is public/u);
    expect(answer.change).toContain("https://buffaloprojects.com/app/settings");
    expect(answer.change).toMatch(/You never do it for them\.$/u);
  });
});

describe("what an agent is on now", () => {
  const focus = (title: string, label: string, at: string) => ({
    kind: "focus",
    title,
    at,
    actor: { kind: "agent", label },
  });

  it("is a goal for half an hour, newest per agent, so another agent doesn't start the same thing", () => {
    const answer = nowAnswer({
      site: "https://buffaloprojects.com",
      at: new Date("2026-12-17T12:00:00.000Z"),
      portfolio: { projects: [{ project: { id: "p1", name: "Koda" } }] },
      handoffs: null,
      week: null,
      focus: {
        id: "p1",
        record: {
          recent: [
            focus("Pricing page", "Cursor", "2026-12-17T11:50:00.000Z"),
            focus("Older thing", "Cursor", "2026-12-17T11:40:00.000Z"),
            focus("Lapsed", "Codex", "2026-12-17T11:00:00.000Z"),
            {
              kind: "note",
              title: "Not a focus",
              at: "2026-12-17T11:55:00.000Z",
              actor: { kind: "agent", label: "Codex" },
            },
          ],
        },
      },
    });
    expect(answer.goals).toEqual([
      {
        from: "focus",
        goal: "Pricing page (Cursor is on it)",
        project: "Koda",
        turn: "an-agent",
        left: [],
        closes:
          "It lapses half an hour after it was said; the work shows when its source is read",
        by: null,
        call: null,
        link: null,
      },
    ]);
  });
});
