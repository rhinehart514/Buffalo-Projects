// @vitest-environment node

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  compactHandoffList,
  HANDOFF_PROMPT_NAME,
  HANDOFF_TOOL_NAMES,
  type Json,
  yourMoveLine,
} from "buffalo-projects-mcp/servers";

import { createPublicMcpServer } from "@/adapters/mcp/publicServer";

const KEY = "bpk_koda01.secretsecretsecretsecret";

beforeEach(() => {
  vi.stubEnv("BUFFALO_TOKEN", KEY);
  vi.stubEnv("BUFFALO_API_URL", "https://buffaloprojects.com");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

async function withClient<T>(
  run: (client: Client) => Promise<T>,
  waitingCount?: () => Promise<number>,
): Promise<T> {
  const [clientTransport, serverTransport] =
    InMemoryTransport.createLinkedPair();
  const server = createPublicMcpServer({
    record: waitingCount ? { canManage: false, waitingCount } : true,
  });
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
  it("list the handoff tools with honest annotations and the A2A states", async () => {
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
      idempotentHint: false,
    });
    expect(byName.get("buffalo.handoffs")?.description).toContain(
      "input-required",
    );
    expect(byName.get("buffalo.handoff")?.description).toMatch(
      /Only a signed-in person approves consent/u,
    );
    expect(byName.get("buffalo.handoff")?.description).toContain("canHandTo");
    const states = JSON.stringify(byName.get("buffalo.handoff")?.inputSchema);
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
    // Rules and routes (12/17): an agent reads them and only asks its person.
    const rules = byName.get("buffalo.handoff_rules");
    expect(rules?.description).toMatch(/You never turn a rule on/u);
    expect(rules?.description).toMatch(/Nothing is ever sent/u);
    const ruleSchema = JSON.stringify(rules?.inputSchema);
    for (const id of ["site-down", "waited", "quiet"]) {
      expect(ruleSchema).toContain(`"${id}"`);
    }
    // An agent can only ask to turn one on: off is its person's, in Settings.
    expect(ruleSchema).toContain('"const":true');
    expect(ruleSchema).not.toContain("removeRoute");
    expect(
      JSON.stringify(byName.get("buffalo.handoff")?.inputSchema),
    ).not.toMatch(/"required":\[[^\]]*"to"/u);
  });

  it("read a project's rules, and ask the person to turn one on or confirm a route", async () => {
    const seen = recordFetch({
      status: "asked",
      link: "https://buffaloprojects.com/h/h9",
      handoffId: "h9",
      note: "Give your person the link: it takes effect only when they approve it there",
    });
    const asked = await withClient(async (client) => {
      await client.callTool({
        name: "buffalo.handoff_rules",
        arguments: { projectId: "p1" },
      });
      await client.callTool({
        name: "buffalo.handoff_rules",
        arguments: { projectId: "p1", rule: "site-down", on: true },
      });
      return client.callTool({
        name: "buffalo.handoff_rules",
        arguments: {
          projectId: "p1",
          route: { kind: "check", to: { kind: "agent", keyId: "koda01" } },
        },
      });
    });
    expect(seen).toEqual([
      {
        method: "GET",
        path: "/api/projects/p1/handoff-rules",
        auth: `Bearer ${KEY}`,
        body: null,
      },
      {
        method: "POST",
        path: "/api/projects/p1/handoff-rules",
        auth: `Bearer ${KEY}`,
        body: { rule: "site-down", on: true },
      },
      {
        method: "POST",
        path: "/api/projects/p1/handoff-rules",
        auth: `Bearer ${KEY}`,
        body: {
          route: { kind: "check", to: { kind: "agent", keyId: "koda01" } },
        },
      },
    ]);
    expect(JSON.stringify(asked.content)).toContain(
      "Next: Give your person the link",
    );
  });

  it("refuse turning a rule off or a malformed route before anything leaves the machine", async () => {
    const seen = recordFetch();
    const results = await withClient(async (client) => [
      await client.callTool({
        name: "buffalo.handoff_rules",
        arguments: { projectId: "p1", rule: "site-down", on: false },
      }),
      await client.callTool({
        name: "buffalo.handoff_rules",
        arguments: {
          projectId: "p1",
          route: { kind: "everything", to: { kind: "person", id: "ana" } },
        },
      }),
    ]);
    expect(results.every((result) => result.isError)).toBe(true);
    expect(seen).toEqual([]);
  });

  it("read what waits on this key, changes since a cursor, one project's, or one handoff", async () => {
    const seen = recordFetch({
      waiting: [{ id: "h1", next: "Take it" }],
      forYourPerson: [],
      changed: null,
      cursor: "2026-12-14T14:59:00.000Z",
    });
    const first = await withClient(async (client) => {
      const read = await client.callTool({
        name: "buffalo.handoffs",
        arguments: {},
      });
      await client.callTool({
        name: "buffalo.handoffs",
        arguments: { since: "2026-12-14T14:59:00.000Z" },
      });
      await client.callTool({
        name: "buffalo.handoffs",
        arguments: { projectId: "p1", all: true },
      });
      await client.callTool({
        name: "buffalo.handoffs",
        arguments: { handoffId: "h1" },
      });
      return read;
    });
    expect(seen.map(({ method, path, auth }) => [method, path, auth])).toEqual([
      ["GET", "/api/handoffs", `Bearer ${KEY}`],
      [
        "GET",
        "/api/handoffs?since=2026-12-14T14%3A59%3A00.000Z",
        `Bearer ${KEY}`,
      ],
      ["GET", "/api/projects/p1/handoffs?state=all", `Bearer ${KEY}`],
      ["GET", "/api/handoffs/h1", `Bearer ${KEY}`],
    ]);
    // The count rides first, before the JSON.
    expect(JSON.stringify(first.content)).toContain("Your move (1)");
  });

  it("refuse a since that is not a cursor before anything leaves the machine", async () => {
    const seen = recordFetch();
    const result = await withClient((client) =>
      client.callTool({
        name: "buffalo.handoffs",
        arguments: { since: "yesterday" },
      }),
    );
    expect(result.isError).toBe(true);
    expect(seen).toEqual([]);
  });

  it("hand off work with this key and a clientId, with the next step first", async () => {
    const seen = recordFetch({
      handoff: {
        id: "h1",
        next: "Waiting on a person",
        link: "https://x/h/h1",
      },
    });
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
    expect((result.content as unknown[])[0]).toEqual({
      type: "text",
      text: "Next: Waiting on a person",
    });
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
        name: "buffalo.handoff",
        arguments: {
          projectId: "p1",
          handoffId: "h1",
          state: "input-required",
          message: "Draft ready to send",
          artifacts: [{ url: "https://example.com/draft" }],
          consent: { ask: "Send the launch email to the beta list" },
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
          consent: { ask: "Send the launch email to the beta list" },
        },
      },
    ]);
  });

  it("refuse a call that mixes handing off with moving, and one that does neither, before anything leaves", async () => {
    const seen = recordFetch();
    const calls = [
      // A move that also names new work.
      { projectId: "p1", handoffId: "h1", state: "working", detail: "More" },
      // Words change only as a next step is accepted.
      { projectId: "p1", handoffId: "h1", state: "canceled", ask: "More" },
      // A move with no state.
      { projectId: "p1", handoffId: "h1" },
      // New work with a state.
      { projectId: "p1", clientId: "c1", ask: "Draft it", state: "working" },
      // Neither.
      { projectId: "p1" },
    ];
    for (const args of calls) {
      const result = await withClient((client) =>
        client.callTool({ name: "buffalo.handoff", arguments: args }),
      );
      expect(result.isError).toBe(true);
      expect(JSON.stringify(result.content)).toMatch(
        /To (move a handoff|hand off new work) pass/u,
      );
    }
    expect(seen).toEqual([]);
  });

  it("send a check-in's next steps in one call, and say who got what and what didn't go", async () => {
    const steps = [
      { projectId: "p1", ask: "Glaze mugs", to: { kind: "person", id: "bo" } },
      {
        projectId: "p2",
        ask: "Send photos",
        to: { kind: "link", name: "Sam" },
      },
      { projectId: "p3", ask: "Fix the site", by: "2026-12-29" },
    ];
    const seen = recordFetch({
      steps: [
        { ask: "Glaze mugs", handoff: { id: "h1" }, error: null },
        {
          ask: "Send photos",
          handoff: {
            id: "h2",
            ask: "Send photos",
            outsideLink: "https://x/o/t",
          },
          error: null,
        },
        {
          ask: "Fix the site",
          handoff: null,
          error: "Project is unavailable",
        },
      ],
    });
    const result = await withClient((client) =>
      client.callTool({
        name: "buffalo.handoff",
        arguments: { checkIn: "2026-12-22", steps },
      }),
    );
    expect(result.isError).toBeFalsy();
    const said = JSON.stringify(result.content);
    expect(said).toContain("2 of 3 next steps suggested");
    expect(said).toContain("https://x/o/t");
    expect(said).toContain("Project is unavailable");
    expect(seen).toEqual([
      {
        method: "POST",
        path: "/api/handoffs",
        auth: `Bearer ${KEY}`,
        body: { checkIn: "2026-12-22", steps },
      },
    ]);
  });

  it("refuse steps mixed with anything else, or with notes on one, before anything leaves", async () => {
    const seen = recordFetch();
    const steps = [{ projectId: "p1", ask: "Glaze mugs" }];
    const answers = await withClient((client) =>
      Promise.all(
        [
          { steps },
          { checkIn: "2026-12-22" },
          { checkIn: "2026-12-22", steps, projectId: "p1" },
          { checkIn: "2026-12-22", steps, detail: "The whole transcript" },
          {
            checkIn: "2026-12-22",
            steps: [{ ...steps[0], transcript: "So, um" }],
          },
          { clientId: "c1", ask: "Draft it" },
        ].map((args) =>
          client.callTool({ name: "buffalo.handoff", arguments: args }),
        ),
      ),
    );
    expect(answers.map(({ isError }) => isError)).toEqual(
      answers.map(() => true),
    );
    expect(seen).toEqual([]);
  });

  it("accept a suggested step in the person's own words", async () => {
    const seen = recordFetch();
    await withClient((client) =>
      client.callTool({
        name: "buffalo.handoff",
        arguments: {
          projectId: "p1",
          handoffId: "h1",
          state: "working",
          ask: "Glaze six mugs",
        },
      }),
    );
    expect(seen).toMatchObject([
      {
        path: "/api/projects/p1/handoffs/h1",
        body: { state: "working", ask: "Glaze six mugs" },
      },
    ]);
  });

  it("read the last check-in back with how each step stands, from its evidence", async () => {
    const line = (ask: string, state: string, closedBy: string | null) => ({
      id: ask,
      ask,
      projectName: "Kiln",
      state,
      closedBy,
      checkIn: { on: "2026-12-22", by: "2026-12-29", accepted: true },
    });
    recordFetch({
      waiting: [],
      forYourPerson: [
        {
          id: "s",
          ask: "Sweep up",
          link: "https://x/h/s",
          checkIn: { on: "2026-12-22", accepted: false },
        },
      ],
      lastCheckIn: [
        line("Glaze mugs", "completed", "evidence"),
        line("Order clay", "completed", "person"),
        line("Fire the kiln", "working", null),
      ],
      cursor: "c",
    });
    const read = await withClient((client) =>
      client.callTool({ name: "buffalo.handoffs", arguments: {} }),
    );
    const said = JSON.stringify(read.content);
    expect(said).toMatch(/Glaze mugs.{0,60}done, a source shows it/u);
    expect(said).toMatch(/Order clay.{0,60}done, they said/u);
    expect(said).toMatch(/Fire the kiln.{0,60}still open/u);
    expect(said).toMatch(/Sweep up.{0,80}accept, change or drop/u);
  });

  it("preview steps without sending them", async () => {
    const seen = recordFetch();
    const answer = await withClient((client) =>
      client.callTool({
        name: "buffalo.handoff",
        arguments: {
          checkIn: "2026-12-22",
          steps: [{ projectId: "p1", ask: "Glaze mugs" }],
          preview: true,
        },
      }),
    );
    expect(JSON.stringify(answer.content)).toContain(
      "Each person sees only their own steps",
    );
    expect(seen.filter(({ method }) => method !== "GET")).toEqual([]);
  });

  it("refuse a link sent as url on a move, and a rule named without on, instead of dropping or writing", async () => {
    const seen = recordFetch();
    const base = { projectId: "p1" };
    const answers = await withClient(async (client) => [
      await client.callTool({
        name: "buffalo.handoff",
        arguments: {
          ...base,
          handoffId: "h1",
          state: "completed",
          message: "Done",
          url: "https://example.com/proof",
        },
      }),
      await client.callTool({
        name: "buffalo.handoff_rules",
        arguments: { ...base, rule: "quiet" },
      }),
    ]);
    expect(answers.map((answer) => answer.isError)).toEqual([true, true]);
    expect(seen).toEqual([]);
  });

  it("refuse a move back to submitted before anything leaves the machine", async () => {
    const seen = recordFetch();
    const result = await withClient((client) =>
      client.callTool({
        name: "buffalo.handoff",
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
        name: "buffalo.handoff",
        arguments: { projectId: "p1", handoffId: "h1", state: "completed" },
      }),
    );
    expect(result.isError).toBe(true);
    expect(JSON.stringify(result.content)).toContain("needs a person");
  });

  it("offer a prompt that walks through handing off and picking up work", async () => {
    const { prompts, handing, picking } = await withClient(async (client) => ({
      prompts: (await client.listPrompts()).prompts,
      handing: await client.getPrompt({
        name: HANDOFF_PROMPT_NAME,
        arguments: { ask: "Review the deck", projectId: "p1" },
      }),
      picking: await client.getPrompt({ name: HANDOFF_PROMPT_NAME }),
    }));
    expect(prompts.map((prompt) => prompt.name)).toContain(HANDOFF_PROMPT_NAME);
    const text = (result: typeof handing) =>
      result.messages.map((message) => JSON.stringify(message.content)).join();
    expect(text(handing)).toContain("Review the deck");
    expect(text(handing)).toContain("canHandTo");
    expect(text(picking)).toContain("forYourPerson");
    expect(text(picking)).toContain("never");
  });
});

describe("compactHandoffList", () => {
  it("keeps each listed handoff's latest move and its count, not every move", () => {
    const move = (state: string, message: string | null) => ({
      state,
      at: "2026-12-15T10:00:00.000Z",
      by: { kind: "agent", keyId: "koda01" },
      message,
    });
    const list = compactHandoffList({
      waiting: [
        {
          id: "h1",
          ask: "Draft the application",
          history: [move("submitted", null), move("working", "on it")],
        },
      ],
      counts: { p1: 1 },
      cursor: "2026-12-15T10:00:00.000Z",
    });
    expect(list).toEqual({
      waiting: [
        {
          id: "h1",
          ask: "Draft the application",
          lastMove: move("working", "on it"),
          moves: 2,
        },
      ],
      counts: { p1: 1 },
      cursor: "2026-12-15T10:00:00.000Z",
    });
  });
});

describe("the switchboard in the tool schemas (12/17)", () => {
  it("take doneWhen and hand to a handle or a link, and say what reads carry", async () => {
    const tools = await withClient(
      async (client) => (await client.listTools()).tools,
    );
    const byName = new Map(tools.map((tool) => [tool.name, tool]));
    const handoff = JSON.stringify(byName.get("buffalo.handoff")?.inputSchema);
    for (const kind of ['"handle"', '"link"', '"person"', '"agent"']) {
      expect(handoff).toContain(kind);
    }
    expect(handoff).toContain('"doneWhen"');
    for (const kind of [
      '"ship"',
      '"commit"',
      '"check"',
      '"measure"',
      '"page"',
    ]) {
      expect(handoff).toContain(kind);
    }
    expect(byName.get("buffalo.handoff")?.description).toMatch(
      /outsideLink[\s\S]*nothing is sent[\s\S]*same whether or not a handle has an account/u,
    );
    const read = byName.get("buffalo.handoffs")?.description ?? "";
    for (const word of [
      "closers",
      "delivered",
      "context",
      "closedBy",
      "scopes",
    ]) {
      expect(read).toContain(word);
    }
  });

  it("start every buffalo.* answer with whose move it is, only when something waits", async () => {
    recordFetch({ waiting: [], forYourPerson: [], cursor: "c" });
    const waiting = await withClient(
      (client) => client.callTool({ name: "buffalo.handoffs", arguments: {} }),
      async () => 2,
    );
    const first = (waiting.content as { text: string }[])[0]?.text;
    expect(first).toBe(yourMoveLine(2));
    expect(first).toBe(
      "Waiting on you or your person: 2 handoffs (buffalo.handoffs)",
    );
    const none = await withClient(
      (client) => client.callTool({ name: "buffalo.handoffs", arguments: {} }),
      async () => 0,
    );
    expect(JSON.stringify(none.content)).not.toContain(
      "Waiting on you or your person:",
    );
    const failing = await withClient(
      (client) => client.callTool({ name: "buffalo.handoffs", arguments: {} }),
      () => Promise.reject(new Error("down")),
    );
    expect(failing.isError).toBeFalsy();
  });

  it("counts whose move it is after the call, so the line includes what the call just did", async () => {
    recordFetch({ waiting: [], forYourPerson: [], cursor: "c" });
    let called = false;
    const fetched = globalThis.fetch;
    vi.stubGlobal("fetch", async (...args: Parameters<typeof fetch>) => {
      await new Promise((resolve) => setTimeout(resolve, 5));
      called = true;
      return fetched(...args);
    });
    const answer = await withClient(
      (client) => client.callTool({ name: "buffalo.handoffs", arguments: {} }),
      async () => (called ? 1 : 0),
    );
    expect((answer.content as { text: string }[])[0]?.text).toBe(
      yourMoveLine(1),
    );
  });
});
