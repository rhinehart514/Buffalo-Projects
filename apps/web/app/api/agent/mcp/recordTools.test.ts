// @vitest-environment node

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import {
  FUNDING_TOOL_NAMES,
  HANDOFF_TOOL_NAMES,
  ACCOUNT_TOOL_NAMES,
  NOW_TOOL_NAMES,
  RECORD_TOOL_NAMES,
  TEAM_TOOL_NAMES,
  ROLE_TOOL_NAMES,
  WEEK_TOOL_NAMES,
} from "buffalo-projects-mcp/servers";

import {
  createPublicMcpServer,
  type PublicMcpServerOptions,
} from "@/adapters/mcp/publicServer";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

async function withClient<T>(
  run: (client: Client) => Promise<T>,
  record: PublicMcpServerOptions["record"] = true,
): Promise<T> {
  const [clientTransport, serverTransport] =
    InMemoryTransport.createLinkedPair();
  const server = createPublicMcpServer({ record });
  const client = new Client({ name: "record-protocol-test", version: "0.0.0" });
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

describe("project record tools", () => {
  it("list eight record tools plus funding, the three team tools, handoffs, handoff rules, the week and an employer's jobs, with honest annotations", async () => {
    // The composed server also lists every public tool; these are the record's.
    const tools = await withClient(async (client) =>
      (await client.listTools()).tools.filter((tool) =>
        tool.name.startsWith("buffalo."),
      ),
    );
    const names: readonly string[] = RECORD_TOOL_NAMES;
    // The record, funding and teams, nothing else: no scanner or legacy project tools.
    expect(tools.map((tool) => tool.name).sort()).toEqual(
      [
        ...names,
        ...FUNDING_TOOL_NAMES,
        ...TEAM_TOOL_NAMES,
        ...HANDOFF_TOOL_NAMES,
        ...ROLE_TOOL_NAMES,
        ...WEEK_TOOL_NAMES,
        ...NOW_TOOL_NAMES,
        ...ACCOUNT_TOOL_NAMES,
      ].sort(),
    );
    const record = tools.filter((tool) => names.includes(tool.name));
    expect(record).toHaveLength(8);
    expect(tools).toHaveLength(20);
    expect(
      tools.find((t) => t.name === "buffalo.week")?.annotations,
    ).toMatchObject({ readOnlyHint: true });
    expect(
      record.find((t) => t.name === "buffalo.project")?.annotations,
    ).toMatchObject({ readOnlyHint: true });
    // An agent learns what moves a project, never a score to raise.
    const projectDescription = record.find(
      (t) => t.name === "buffalo.project",
    )?.description;
    expect(projectDescription).toMatch(
      /Only what a source read moves its Stage/u,
    );
    expect(projectDescription).not.toMatch(/health|score|points/iu);
    expect(
      record.find((t) => t.name === "buffalo.record")?.annotations,
    ).toMatchObject({
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
    });
    for (const tool of record) {
      expect(tool.description).toContain("cannot publish");
      expect(tool.description).not.toMatch(
        /Ask first|briefVersion|boundar|(?<!on)board|loop|inbox|buffalo\.(portfolio|loop|inbox|hand|propose|ask)\b/iu,
      );
    }
    for (const tool of tools) {
      expect(Object.keys(tool.inputSchema.properties ?? {})).not.toContain(
        "briefVersion",
      );
    }
  });

  it("draw buffalo.project, buffalo.onboard, buffalo.team and the handoff tools in the same card, served on the same connection", async () => {
    const { tool, onboard, team, handoffs, resources, card } = await withClient(
      async (client) => {
        const listed = (await client.listTools()).tools;
        const project = listed.find((t) => t.name === "buffalo.project");
        const uri = z
          .object({ ui: z.object({ resourceUri: z.string() }) })
          .parse(project?._meta).ui.resourceUri;
        return {
          tool: project,
          onboard: listed.find((t) => t.name === "buffalo.onboard"),
          team: listed.find((t) => t.name === "buffalo.team"),
          handoffs: ["buffalo.handoffs", "buffalo.handoff"].map(
            (name) => listed.find((t) => t.name === name)?._meta,
          ),
          resources: (await client.listResources()).resources,
          card: await client.readResource({ uri }),
        };
      },
    );
    expect(tool?._meta).toEqual({
      ui: {
        resourceUri: "ui://buffalo-projects/projects/v6.html",
        visibility: ["model", "app"],
      },
    });
    expect(team?._meta).toEqual(tool?._meta);
    expect(onboard?._meta).toEqual(tool?._meta);
    expect(handoffs).toEqual([tool?._meta, tool?._meta]);
    expect(resources.map((resource) => resource.uri)).toContain(
      "ui://buffalo-projects/projects/v6.html",
    );
    const [contents] = card.contents;
    expect(contents?.mimeType).toBe("text/html;profile=mcp-app");
    expect(contents && "text" in contents ? contents.text : "").toContain(
      "Your projects",
    );
  });

  it("offer only the kinds an agent writes, in the schema and the description", async () => {
    const tools = await withClient(
      async (client) => (await client.listTools()).tools,
    );
    const tool = tools.find((candidate) => candidate.name === "buffalo.record");
    const writable = [
      "note",
      "check",
      "measure",
      "commit",
      "release",
      "deploy",
      "focus",
      "submission",
    ];
    expect(tool?.description).toContain(
      `Kinds you can write: ${writable.join(", ")}.`,
    );
    const schema = JSON.stringify(tool?.inputSchema);
    for (const kind of writable) {
      expect(schema).toContain(`"${kind}"`);
    }
    for (const gone of [
      "task",
      "question",
      "finding",
      "request",
      "next",
      "loop",
      "decision",
    ]) {
      expect(schema).not.toContain(`"${gone}"`);
    }
  });

  it("send a write to the record with the agent's key and return the per-event outcome", async () => {
    vi.stubEnv("BUFFALO_TOKEN", "bpk_koda01.secretsecretsecretsecret");
    vi.stubEnv("BUFFALO_API_URL", "https://buffaloprojects.com");
    const fetchMock = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        const request = new Request(input, init);
        expect(new URL(request.url).pathname).toBe("/api/projects/p1/events");
        expect(request.headers.get("x-buffalo-brief")).toBeNull();
        expect(request.headers.get("authorization")).toBe(
          "Bearer bpk_koda01.secretsecretsecretsecret",
        );
        expect(await request.json()).toEqual({
          events: [
            { clientId: "run-7", kind: "note", title: "Checkout returns 500" },
          ],
        });
        return Response.json({
          results: [{ id: "e1", clientId: "run-7", outcome: "recorded" }],
        });
      },
    );
    vi.stubGlobal("fetch", fetchMock);
    const result = await withClient((client) =>
      client.callTool({
        name: "buffalo.record",
        arguments: {
          projectId: "p1",
          events: [
            { clientId: "run-7", kind: "note", title: "Checkout returns 500" },
          ],
        },
      }),
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(result.isError).toBeFalsy();
    expect(JSON.stringify(result.content)).toContain("recorded");
  });

  it("read an employer's jobs and draft one, and offer no way to post it", async () => {
    vi.stubEnv("BUFFALO_TOKEN", "bpk_roles.secret");
    vi.stubEnv("BUFFALO_API_URL", "https://buffaloprojects.com");
    const fetcher = vi
      .fn()
      .mockImplementation(async () => Response.json({ drafted: true }));
    vi.stubGlobal("fetch", fetcher);

    await withClient(async (client) => {
      await client.callTool({ name: "buffalo.roles", arguments: {} });
      await client.callTool({
        name: "buffalo.role_draft",
        arguments: { title: "Line Cook", preview: true },
      });
      await client.callTool({
        name: "buffalo.role_draft",
        arguments: { title: "Line Cook", publish: true },
      });
    });

    const sent = fetcher.mock.calls.map(
      ([input, init]: [string | URL | Request, RequestInit | undefined]) =>
        new Request(input, init),
    );
    expect(sent.map(({ method, url }) => `${method} ${url}`)).toEqual([
      "GET https://buffaloprojects.com/api/agents/roles",
      "POST https://buffaloprojects.com/api/agents/roles",
    ]);
    expect(await sent[1]?.json()).toEqual({ title: "Line Cook" });
  });

  it("offer no way to keep jobs current while that is closed", async () => {
    const names = await withClient(async (client) =>
      (await client.listTools()).tools.map((tool) => tool.name),
    );
    expect(names).not.toContain("buffalo.role_sync");
    expect(
      await withClient(async (client) => client.getInstructions()),
    ).not.toContain("buffalo.role_sync");
  });

  it("send an employer's whole list once it is open, and preview it as public", async () => {
    vi.stubEnv("BUFFALO_TOKEN", "bpk_roles.secret");
    vi.stubEnv("BUFFALO_API_URL", "https://buffaloprojects.com");
    const fetcher = vi
      .fn()
      .mockImplementation(async () => Response.json({ applied: true }));
    vi.stubGlobal("fetch", fetcher);
    const open = { canManage: true, agentPosting: true };
    const list = { idempotencyKey: "monday", openings: [{ title: "Host" }] };

    const { tool, preview, instructions } = await withClient(async (client) => {
      const listed = (await client.listTools()).tools;
      const answered = await client.callTool({
        name: "buffalo.role_sync",
        arguments: { ...list, preview: true },
      });
      await client.callTool({ name: "buffalo.role_sync", arguments: list });
      return {
        tool: listed.find((t) => t.name === "buffalo.role_sync"),
        preview: JSON.stringify(answered.content),
        instructions: client.getInstructions(),
      };
    }, open);

    expect(tool?.annotations).toMatchObject({
      readOnlyHint: false,
      destructiveHint: true,
      openWorldHint: true,
    });
    expect(preview).toContain("go public");
    expect(instructions).toContain("buffalo.role_sync");
    expect(fetcher).toHaveBeenCalledTimes(1);
    const [input, init] = fetcher.mock.calls[0] as [string, RequestInit];
    const sent = new Request(input, init);
    expect(`${sent.method} ${sent.url}`).toBe(
      "PUT https://buffaloprojects.com/api/agents/roles",
    );
    expect(await sent.json()).toEqual(list);
  });

  it("read the person's week with their key, and never write it", async () => {
    vi.stubEnv("BUFFALO_TOKEN", "bpk_week.secret");
    vi.stubEnv("BUFFALO_API_URL", "https://buffaloprojects.com");
    const week = {
      since: "2026-12-09T15:00:00.000Z",
      checkedAt: "2026-12-14T11:00:00.000Z",
      days: [],
      searches: [],
      savedChanges: [],
      applications: [],
    };
    const fetcher = vi.fn().mockResolvedValue(Response.json(week));
    vi.stubGlobal("fetch", fetcher);

    const result = await withClient((client) =>
      client.callTool({ name: "buffalo.week", arguments: {} }),
    );

    const [input, init] = fetcher.mock.calls[0] as [
      string | URL | Request,
      RequestInit | undefined,
    ];
    const request = new Request(input, init);
    expect(request.url).toBe("https://buffaloprojects.com/api/week");
    expect(request.method).toBe("GET");
    expect(request.headers.get("authorization")).toBe("Bearer bpk_week.secret");
    const text = z
      .array(z.object({ type: z.literal("text"), text: z.string() }))
      .parse(result.content)
      .map((block) => block.text)
      .join("");
    expect(text).toContain("2026-12-09T15:00:00.000Z");
  });

  it("ask for what is new since a cursor, once that is open", async () => {
    vi.stubEnv("BUFFALO_TOKEN", "bpk_week.secret");
    vi.stubEnv("BUFFALO_API_URL", "https://buffaloprojects.com");
    const news = { news: [], cursor: "1.b", more: false, missed: false };
    const fetcher = vi.fn().mockResolvedValue(Response.json(news));
    vi.stubGlobal("fetch", fetcher);

    const result = await withClient(
      (client) =>
        client.callTool({ name: "buffalo.week", arguments: { cursor: "1.a" } }),
      { canManage: false, weekCursor: true },
    );

    const [input, init] = fetcher.mock.calls[0] as [
      string | URL | Request,
      RequestInit | undefined,
    ];
    expect(new Request(input, init).url).toBe(
      "https://buffaloprojects.com/api/week?cursor=1.a",
    );
    expect(JSON.stringify(result.content)).toContain("1.b");
  });

  it("pass the record's refusal of a retired kind back to the agent", async () => {
    vi.stubEnv("BUFFALO_TOKEN", "bpk_koda01.secretsecretsecretsecret");
    vi.stubEnv("BUFFALO_API_URL", "https://buffaloprojects.com");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json(
          {
            error:
              "task is retired since 12/12: record a note, or keep the work in your own tracker",
          },
          { status: 400 },
        ),
      ),
    );
    const result = await withClient((client) =>
      client.callTool({
        name: "buffalo.record",
        arguments: {
          projectId: "p1",
          events: [{ clientId: "n1", kind: "note", title: "Shipped" }],
        },
      }),
    );
    expect(result.isError).toBe(true);
    expect(JSON.stringify(result.content)).toContain("record a note");
  });

  it("reject a malformed event before anything leaves the machine", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const result = await withClient((client) =>
      client.callTool({
        name: "buffalo.record",
        arguments: {
          projectId: "p1",
          events: [{ kind: "note", title: "no client id" }],
        },
      }),
    );
    expect(result.isError).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("read the owners' notes and the record in buffalo.project, with no brief version or board", async () => {
    vi.stubEnv("BUFFALO_TOKEN", "bpk_koda01.secretsecretsecretsecret");
    vi.stubEnv("BUFFALO_API_URL", "https://buffaloprojects.com");
    const paths: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
        const path = new URL(new Request(input, init).url).pathname;
        paths.push(path);
        if (path === "/api/projects/p1/brief") {
          return Response.json({ markdown: "# P1\n\n## Who it's for" });
        }
        if (path === "/api/projects/p1/changes") {
          return Response.json({ changes: [], cursor: "c1", more: false });
        }
        return Response.json({ project: { id: "p1" } });
      }),
    );
    const result = await withClient((client) =>
      client.callTool({
        name: "buffalo.project",
        arguments: { projectId: "p1" },
      }),
    );
    expect(result.isError).toBeFalsy();
    const text = JSON.stringify(result.content);
    expect(text).toContain("Who it's for");
    expect(text).toContain('\\"changesCursor\\":\\"c1\\"');
    expect(text).not.toMatch(/briefVersion|board/u);
    expect(paths.sort()).toEqual([
      "/api/handoffs",
      "/api/projects/p1",
      "/api/projects/p1/agent-help",
      "/api/projects/p1/brief",
      "/api/projects/p1/changes",
    ]);
  });

  it("return agent help with a project, and null when it can't be read", async () => {
    vi.stubEnv("BUFFALO_TOKEN", "bpk_koda01.secretsecretsecretsecret");
    vi.stubEnv("BUFFALO_API_URL", "https://buffaloprojects.com");
    const help = {
      commits: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 4],
      agentCommits: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 4],
      share: [
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        0.5,
        1,
      ],
      overall: 5 / 6,
      agents: [{ agent: "Claude", commits: 5 }],
    };
    let helpAnswers = true;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
        const path = new URL(new Request(input, init).url).pathname;
        if (path === "/api/projects/p1/brief") {
          return Response.json({ markdown: "# P1" });
        }
        if (path === "/api/projects/p1/changes") {
          return Response.json({ changes: [], cursor: "c1", more: false });
        }
        if (path === "/api/projects/p1/agent-help") {
          return helpAnswers
            ? Response.json({ agentHelp: help })
            : Response.json({ error: "Try again" }, { status: 503 });
        }
        return Response.json({ project: { id: "p1" } });
      }),
    );
    const read = async () => {
      const result = await withClient((client) =>
        client.callTool({
          name: "buffalo.project",
          arguments: { projectId: "p1" },
        }),
      );
      expect(result.isError ?? false).toBe(false);
      // The JSON is the last block; the now list leads as text.
      const json = z
        .array(z.object({ text: z.string() }))
        .parse(result.content)
        .at(-1);
      return JSON.parse(json?.text ?? "{}");
    };
    expect((await read()).agentHelp).toEqual(help);
    helpAnswers = false;
    const missed = await read();
    expect(missed.agentHelp).toBeNull();
    expect(missed.record).toEqual({ project: { id: "p1" } });

    const tools = await withClient(
      async (client) => (await client.listTools()).tools,
    );
    expect(
      tools.find((tool) => tool.name === "buffalo.project")?.description,
    ).toContain("agentHelp");
  });
});

describe("buffalo.project measures", () => {
  it("carry the project's measures through, and say they are read from sources", async () => {
    vi.stubEnv("BUFFALO_TOKEN", "bpk_koda01.secretsecretsecretsecret");
    vi.stubEnv("BUFFALO_API_URL", "https://buffaloprojects.com");
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
        const path = new URL(new Request(input, init).url).pathname;
        if (path === "/api/projects/p1/brief") {
          return Response.json({ markdown: "# P1" });
        }
        if (path === "/api/projects/p1/changes") {
          return Response.json({ changes: [], cursor: "c1", more: false });
        }
        return Response.json({
          project: { id: "p1" },
          measures: {
            connected: ["repo"],
            focus: "12 of the last 28 days had progress.",
            measures: { daysWorked: 12, pace: [null, 1.2] },
            backBurner: false,
            skeleton: [
              {
                track: "software",
                slots: [
                  {
                    id: "sold",
                    label: "A first sale",
                    filled: false,
                    evidence: null,
                    fills: ["store", "business"],
                  },
                ],
              },
            ],
          },
          lineage: { from: { id: "p0", name: "Older" }, forks: [] },
        });
      }),
    );
    const listed = await withClient((client) => client.listTools());
    const project = listed.tools.find((t) => t.name === "buffalo.project");
    expect(project?.description).toContain("record.measures");
    expect(project?.description).toContain("record.measures.reported");
    const result = await withClient((client) =>
      client.callTool({
        name: "buffalo.project",
        arguments: { projectId: "p1" },
      }),
    );
    const text = JSON.stringify(result.content);
    expect(text).toContain("12 of the last 28 days had progress.");
    expect(text).toContain('\\"daysWorked\\":12');
    // Skeleton slots, the back burner and lineage reach agents as people see them.
    expect(project?.description).toContain("record.measures.skeleton");
    expect(project?.description).toContain("back burner");
    expect(text).toContain('\\"label\\":\\"A first sale\\"');
    expect(text).toContain('\\"backBurner\\":false');
    expect(text).toContain('\\"name\\":\\"Older\\"');
  });
});

describe("buffalo.project now", () => {
  it("leads with what this agent can act on here: its move, its person's, then what holds it back", async () => {
    vi.stubEnv("BUFFALO_TOKEN", "bpk_koda01.secretsecretsecretsecret");
    vi.stubEnv("BUFFALO_API_URL", "https://buffaloprojects.com");
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
        const path = new URL(new Request(input, init).url).pathname;
        if (path === "/api/projects/p1/brief") {
          return Response.json({ markdown: "# P1" });
        }
        if (path === "/api/handoffs") {
          return Response.json({
            waiting: [
              {
                projectId: "p1",
                ask: "Draft the grant answers",
                next: 'buffalo.handoff { projectId: "p1", handoffId: "h1" }',
              },
              { projectId: "p2", ask: "Elsewhere", next: "not this project" },
            ],
            forYourPerson: [
              {
                projectId: "p1",
                ask: "Approve the launch post",
                link: "https://buffaloprojects.com/h/h2",
              },
            ],
          });
        }
        if (path === "/api/projects/p1") {
          return Response.json({
            project: { id: "p1" },
            measures: {
              health: {
                urgent: [
                  {
                    why: "quiet",
                    fact: "No progress read in 20 days",
                    points: 40,
                    fills: [],
                  },
                  {
                    why: "not-connected",
                    fact: "Usage has no source, so it scores 0",
                    points: 33,
                    fills: ["analytics", "site"],
                  },
                ],
              },
            },
          });
        }
        return Response.json({ error: "Not here" }, { status: 404 });
      }),
    );
    const result = await withClient((client) =>
      client.callTool({
        name: "buffalo.project",
        arguments: { projectId: "p1" },
      }),
    );
    const blocks = z
      .array(z.object({ text: z.string() }))
      .parse(result.content);
    const summary = blocks[0]!.text;
    expect(summary.split("\n")).toEqual([
      "Now, in order (4):",
      '1. Your move: "Draft the grant answers": buffalo.handoff { projectId: "p1", handoffId: "h1" }',
      '2. Waiting on your person: "Approve the launch post"; give them https://buffaloprojects.com/h/h2',
      "3. Holds it back: No progress read in 20 days",
      '4. Holds it back: Usage has no source, so it scores 0: buffalo.connect { projectId: "p1", connector: "plausible" }',
    ]);
    expect(summary).not.toContain("Elsewhere");
    expect(summary).not.toMatch(/\b(should|try|consider|you need)\b/iu);
    const json = z
      .looseObject({ now: z.array(z.looseObject({ kind: z.string() })) })
      .parse(JSON.parse(blocks.at(-1)!.text));
    expect(json.now.map((item) => item.kind)).toEqual([
      "your-move",
      "your-person",
      "urgent",
      "urgent",
    ]);
  });

  it("still reads the project when handoffs can't be read, and says when nothing waits", async () => {
    vi.stubEnv("BUFFALO_TOKEN", "bpk_koda01.secretsecretsecretsecret");
    vi.stubEnv("BUFFALO_API_URL", "https://buffaloprojects.com");
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
        const path = new URL(new Request(input, init).url).pathname;
        if (path === "/api/handoffs") {
          return Response.json({ error: "Not allowed" }, { status: 403 });
        }
        if (path === "/api/projects/p1/brief") {
          return Response.json({ markdown: "# P1" });
        }
        return Response.json({ project: { id: "p1" } });
      }),
    );
    const result = await withClient((client) =>
      client.callTool({
        name: "buffalo.project",
        arguments: { projectId: "p1" },
      }),
    );
    expect(result.isError ?? false).toBe(false);
    const blocks = z
      .array(z.object({ text: z.string() }))
      .parse(result.content);
    expect(blocks[0]!.text).toMatch(/^Now: nothing waits/u);
  });
});

describe("a new agent's first calls", () => {
  function connectedWith(fetchMock: ReturnType<typeof vi.fn>) {
    vi.stubEnv("BUFFALO_TOKEN", "bpk_koda01.secretsecretsecretsecret");
    vi.stubEnv("BUFFALO_BASE_URL", "https://buffaloprojects.com");
    vi.stubGlobal("fetch", fetchMock);
  }

  function text(result: Awaited<ReturnType<Client["callTool"]>>): string {
    return JSON.stringify(result.content);
  }

  it("never get a bare empty portfolio: it says where projects come from", async () => {
    connectedWith(
      vi.fn(async () => Response.json({ projects: [], people: {} })),
    );
    const result = await withClient((client) =>
      client.callTool({ name: "buffalo.project", arguments: {} }),
    );
    expect(result.isError ?? false).toBe(false);
    expect(text(result)).toContain("No projects reach this key yet");
    expect(text(result)).toContain("buffalo.start");
    expect(text(result)).toContain("https://buffaloprojects.com/projects");
  });

  it("name the next call with the first project's id", async () => {
    connectedWith(
      vi.fn(async () =>
        Response.json({
          projects: [{ project: { id: "p1", name: "Koda" }, state: {} }],
          people: {},
        }),
      ),
    );
    const result = await withClient((client) =>
      client.callTool({ name: "buffalo.project", arguments: {} }),
    );
    const [first] = z
      .array(z.object({ text: z.string() }))
      .parse(result.content);
    expect(JSON.parse(first?.text ?? "{}").next).toContain(
      'buffalo.project { projectId: "p1" } (Koda)',
    );
  });

  it("read who else works here with the portfolio, and never miss the portfolio for it", async () => {
    const agents = {
      agents: [{ id: "koda01", name: "Koda", you: true, weeks: [] }],
      recent: [],
    };
    const paths: string[] = [];
    connectedWith(
      vi.fn(async (input: string | URL | Request) => {
        const path = new URL(new Request(input).url).pathname;
        paths.push(path);
        return path === "/api/agents"
          ? Response.json(agents)
          : Response.json({
              projects: [{ project: { id: "p1", name: "Koda" }, state: {} }],
            });
      }),
    );
    const read = async () => {
      const result = await withClient((client) =>
        client.callTool({ name: "buffalo.project", arguments: {} }),
      );
      const [first] = z
        .array(z.object({ text: z.string() }))
        .parse(result.content);
      return z
        .record(z.string(), z.json())
        .parse(JSON.parse(first?.text ?? "{}"));
    };
    // The call log and recent events come only with agents: true.
    // Weekly counts and reach wait for agents: true.
    expect((await read())["agents"]).toEqual({
      agents: [{ id: "koda01", name: "Koda", you: true }],
    });
    expect(paths.sort()).toEqual(["/api/agents", "/api/projects"]);

    connectedWith(
      vi.fn(async (input: string | URL | Request) =>
        new URL(new Request(input).url).pathname === "/api/agents"
          ? Response.json({ error: "This key cannot read" }, { status: 403 })
          : Response.json({ projects: [] }),
      ),
    );
    const fallback = await read();
    expect(fallback["agents"]).toBeUndefined();
    expect(fallback["next"]).toContain("No projects reach this key yet");
  });

  it("turn a wrong project id into a pointer at listing projects", async () => {
    connectedWith(
      vi.fn(async () =>
        Response.json({ error: "Project is unavailable" }, { status: 404 }),
      ),
    );
    const result = await withClient((client) =>
      client.callTool({
        name: "buffalo.project",
        arguments: { projectId: "nope" },
      }),
    );
    expect(result.isError).toBe(true);
    expect(text(result)).toContain("buffalo.project with no projectId");
    expect(text(result)).toContain("Project is unavailable");
  });

  it("describe where every id comes from", async () => {
    const tools = await withClient(
      async (client) => (await client.listTools()).tools,
    );
    for (const tool of tools) {
      const properties: Record<string, { description?: string }> =
        tool.inputSchema.properties ?? {};
      for (const key of ["projectId"]) {
        if (properties[key]) {
          expect(
            properties[key]?.description,
            `${tool.name}.${key}`,
          ).toBeTruthy();
        }
      }
    }
  });
});

describe("buffalo.share", () => {
  function connected(fetchMock: ReturnType<typeof vi.fn>) {
    vi.stubEnv("BUFFALO_TOKEN", "bpk_koda01.secretsecretsecretsecret");
    vi.stubEnv("BUFFALO_BASE_URL", "https://buffaloprojects.com");
    vi.stubGlobal("fetch", fetchMock);
  }

  it("shares a note, lists them and turns one off, each at the project's shared notes", async () => {
    const sent: { path: string; method: string; body: unknown }[] = [];
    connected(
      vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
        const request = new Request(input, init);
        const url = new URL(request.url);
        sent.push({
          path: `${url.pathname}${url.search}`,
          method: request.method,
          body: request.method === "POST" ? await request.json() : null,
        });
        return Response.json({ ok: true });
      }),
    );
    const token = "t".repeat(32);
    await withClient(async (client) => {
      await client.callTool({
        name: "buffalo.share",
        arguments: {
          projectId: "p1",
          text: "Shipped booking.",
          links: [{ url: "https://glaze.example" }],
        },
      });
      await client.callTool({
        name: "buffalo.share",
        arguments: { projectId: "p1" },
      });
      await client.callTool({
        name: "buffalo.share",
        arguments: { projectId: "p1", off: token },
      });
    });
    expect(sent).toEqual([
      {
        path: "/api/projects/p1/shared-notes",
        method: "POST",
        body: {
          text: "Shipped booking.",
          links: [{ url: "https://glaze.example" }],
        },
      },
      { path: "/api/projects/p1/shared-notes", method: "GET", body: null },
      {
        path: `/api/projects/p1/shared-notes?token=${token}`,
        method: "DELETE",
        body: null,
      },
    ]);
  });

  it("refuses text and off together before anything leaves the machine", async () => {
    const fetchMock = vi.fn();
    connected(fetchMock);
    const result = await withClient((client) =>
      client.callTool({
        name: "buffalo.share",
        arguments: { projectId: "p1", text: "Hi", off: "t".repeat(32) },
      }),
    );
    expect(result.isError).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("buffalo.connect", () => {
  // Built at run time so no committed line looks like a real key to a scanner.
  const KEY = ["rk", "test", "abcdefghijklmnopWXYZ"].join("_");
  function connected(fetchMock: ReturnType<typeof vi.fn>) {
    vi.stubEnv("BUFFALO_TOKEN", "bpk_koda01.secretsecretsecretsecret");
    vi.stubEnv("BUFFALO_BASE_URL", "https://buffaloprojects.com");
    vi.stubGlobal("fetch", fetchMock);
  }

  it("sends a key it holds to the project's connections, and the answer never echoes it", async () => {
    const sent: { path: string; method: string; body: unknown }[] = [];
    connected(
      vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
        const request = new Request(input, init);
        sent.push({
          path: new URL(request.url).pathname,
          method: request.method,
          body: await request.json(),
        });
        return Response.json(
          {
            source: { id: "s1", kind: "payments", label: "Stripe" },
            connection: { sourceId: "s1", last4: "WXYZ", state: "reading" },
          },
          { status: 201 },
        );
      }),
    );
    const result = await withClient((client) =>
      client.callTool({
        name: "buffalo.connect",
        arguments: {
          projectId: "p1",
          connector: "stripe",
          key: KEY,
        },
      }),
    );
    expect(result.isError).toBeFalsy();
    expect(sent).toEqual([
      {
        path: "/api/projects/p1/connections",
        method: "POST",
        body: { connector: "stripe", key: KEY },
      },
    ]);
    expect(JSON.stringify(result.content)).not.toContain("abcdefghijklmnop");
    expect(JSON.stringify(result.content)).toContain("WXYZ");
  });

  it("without a key, returns the link the person opens to finish", async () => {
    const fetchMock = vi.fn(async () =>
      Response.json({
        connections: [],
        connectLinks: {
          plausible:
            "https://buffaloprojects.com/projects?view=sources&connect=plausible&project=p1",
        },
      }),
    );
    connected(fetchMock);
    const result = await withClient((client) =>
      client.callTool({
        name: "buffalo.connect",
        arguments: { projectId: "p1", connector: "plausible" },
      }),
    );
    expect(result.isError).toBeFalsy();
    expect(JSON.stringify(result.content)).toContain(
      "projects?view=sources&connect=plausible&project=p1",
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("refuses a connector it doesn't read before anything leaves the machine", async () => {
    const fetchMock = vi.fn();
    connected(fetchMock);
    const result = await withClient((client) =>
      client.callTool({
        name: "buffalo.connect",
        arguments: { projectId: "p1", connector: "ga4", key: "x".repeat(20) },
      }),
    );
    expect(result.isError).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("says agent-reported numbers are never charted", async () => {
    const tools = await withClient(
      async (client) => (await client.listTools()).tools,
    );
    const tool = tools.find((t) => t.name === "buffalo.connect");
    expect(tool?.description).toContain("never charted");
    expect(tool?.description).toMatch(/never an sk_ secret key/u);
  });
});

describe("buffalo.start", () => {
  function connectedWith(fetchMock: ReturnType<typeof vi.fn>) {
    vi.stubEnv("BUFFALO_TOKEN", "bpk_koda01.secretsecretsecretsecret");
    vi.stubEnv("BUFFALO_BASE_URL", "https://buffaloprojects.com");
    vi.stubGlobal("fetch", fetchMock);
  }

  const answer = z.object({
    results: z.array(z.looseObject({ clientId: z.string() })),
    remaining: z.array(z.string()),
    next: z.string(),
  });

  function read(result: Awaited<ReturnType<Client["callTool"]>>) {
    const blocks = z
      .array(z.object({ text: z.string() }))
      .parse(result.content);
    const last = blocks.at(-1)?.text ?? "{}";
    const parsed = answer.parse(JSON.parse(last));
    // The plain line leads, for a host that draws no card; the JSON is last.
    expect(blocks.map((block) => block.text)).toEqual(
      parsed.next ? [parsed.next, last] : [last],
    );
    return parsed;
  }

  it("starts several projects in one call, each its own request, and keeps going past a refusal", async () => {
    const sent: unknown[] = [];
    connectedWith(
      vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
        const request = new Request(input, init);
        expect(new URL(request.url).pathname).toBe("/api/projects");
        expect(request.method).toBe("POST");
        expect(request.headers.get("authorization")).toBe(
          "Bearer bpk_koda01.secretsecretsecretsecret",
        );
        const body = z
          .object({ clientId: z.string(), name: z.string() })
          .passthrough()
          .parse(await request.json());
        sent.push(body);
        if (body.clientId === "github:ana/taken") {
          return Response.json(
            {
              error: "ana/taken already belongs to another project",
              code: "taken",
            },
            { status: 409 },
          );
        }
        return Response.json(
          {
            project: { id: `p-${body.name}`, name: body.name, line: "" },
            started: true,
            sources: [
              { kind: "repo", label: "ana/live", history: "read" },
              { kind: "site", label: "live.example.com", history: "nightly" },
            ],
          },
          { status: 201 },
        );
      }),
    );
    const result = await withClient((client) =>
      client.callTool({
        name: "buffalo.start",
        arguments: {
          projects: [
            {
              clientId: "github:ana/live",
              name: "Live",
              line: "A live thing",
              repo: "ana/live",
              site: "https://live.example.com",
            },
            { clientId: "github:ana/taken", name: "Taken", repo: "ana/taken" },
            { clientId: "idea:van", name: "Van" },
          ],
        },
      }),
    );
    expect(result.isError ?? false).toBe(false);
    expect(sent).toEqual([
      {
        clientId: "github:ana/live",
        name: "Live",
        line: "A live thing",
        repo: "ana/live",
        site: "https://live.example.com",
      },
      { clientId: "github:ana/taken", name: "Taken", repo: "ana/taken" },
      { clientId: "idea:van", name: "Van" },
    ]);
    const { results, remaining, next } = read(result);
    expect(remaining).toEqual([]);
    expect(results[0]).toMatchObject({
      projectId: "p-Live",
      started: true,
      sources: [
        { label: "ana/live", history: "read" },
        { label: "live.example.com", history: "nightly" },
      ],
    });
    expect(results[1]).toEqual({
      clientId: "github:ana/taken",
      error:
        "ana/taken already belongs to another project. It is not on any project of your person's, so retrying or reading their projects won't help, and whose it is stays private. Tell your person. If it is a teammate's, ask them for their team's join link, then call buffalo.team_ask { kind: \"join\", link }; their projects come with the team.",
    });
    expect(results[2]).toMatchObject({ projectId: "p-Van" });
    expect(next).toContain("Some weren't started");
    expect(next).toContain('buffalo.project { projectId: "p-Live" }');
  });

  it("passes on the code a channel needs before it is read, and says where it goes", async () => {
    connectedWith(
      vi.fn(async () =>
        Response.json(
          {
            project: { id: "p-show", name: "Show", line: "" },
            started: true,
            sources: [
              {
                kind: "channel",
                label: "Rust Belt Radio",
                history: "unconfirmed",
                confirm: {
                  code: "bp-k7m2qx",
                  service: "Apple Podcasts",
                  place: "the show's description",
                },
              },
            ],
          },
          { status: 201 },
        ),
      ),
    );
    const result = await withClient((client) =>
      client.callTool({
        name: "buffalo.start",
        arguments: {
          projects: [
            {
              clientId: "site:show",
              name: "Show",
              site: "https://podcasts.apple.com/us/podcast/rust-belt-radio/id1",
            },
          ],
        },
      }),
    );
    const { results } = read(result);
    expect(results[0]).toMatchObject({
      sources: [
        {
          history: "unconfirmed",
          confirm: { code: "bp-k7m2qx" },
          says: "Not confirmed yet: your person adds bp-k7m2qx to the show's description on Apple Podcasts, then attach it again to check. Nothing is read or shown until then.",
        },
      ],
    });
  });

  it("refuses more than ten in a call and anything but its own fields", async () => {
    const fetchMock = vi.fn();
    connectedWith(fetchMock);
    const many = Array.from({ length: 11 }, (_, index) => ({
      clientId: `c${index}`,
      name: `P${index}`,
    }));
    const tooMany = await withClient((client) =>
      client.callTool({ name: "buffalo.start", arguments: { projects: many } }),
    );
    expect(tooMany.isError).toBe(true);
    const owner = await withClient((client) =>
      client.callTool({
        name: "buffalo.start",
        arguments: {
          projects: [{ clientId: "c", name: "P", ownerId: "someone-else" }],
        },
      }),
    );
    expect(owner.isError).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("is listed as an idempotent write that says it is private", async () => {
    const tools = await withClient(
      async (client) => (await client.listTools()).tools,
    );
    const start = tools.find((tool) => tool.name === "buffalo.start");
    expect(start?.annotations).toMatchObject({
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
    });
    expect(start?.description).toContain("private");
    expect(start?.description).toContain("nothing becomes public");
  });
});

describe("buffalo.onboard", () => {
  function connectedWith(fetchMock: ReturnType<typeof vi.fn>) {
    vi.stubEnv("BUFFALO_TOKEN", "bpk_koda01.secretsecretsecretsecret");
    vi.stubEnv("BUFFALO_BASE_URL", "https://buffaloprojects.com");
    vi.stubGlobal("fetch", fetchMock);
  }

  const answer = z.object({
    candidates: z.array(
      z.looseObject({
        clientId: z.string(),
        status: z.string(),
        note: z.string(),
      }),
    ),
    steps: z.array(
      z.object({
        id: z.string(),
        done: z.boolean(),
        says: z.string(),
        choices: z.array(z.string()).optional(),
        call: z
          .object({
            tool: z.string(),
            arguments: z.record(z.string(), z.unknown()),
          })
          .nullable(),
      }),
    ),
    next: z.string(),
    wants: z.array(z.string()),
    leftovers: z
      .array(z.object({ ids: z.array(z.string()), why: z.string() }))
      .optional(),
  });

  function read(result: Awaited<ReturnType<Client["callTool"]>>) {
    const blocks = z
      .array(z.object({ text: z.string() }))
      .parse(result.content);
    const last = blocks.at(-1)?.text ?? "{}";
    const parsed = answer.parse(JSON.parse(last));
    // The plain line leads, for a host that draws no card; the JSON is last.
    expect(blocks.map((block) => block.text)).toEqual(
      parsed.next ? [parsed.next, last] : [last],
    );
    return parsed;
  }

  const candidate = (
    clientId: string,
    status: string,
    extra: { pushedAt?: string } = {},
  ) => ({
    clientId,
    name: clientId,
    repo: clientId,
    status,
    projectId: status === "yours" ? "p-live" : null,
    note:
      status === "taken"
        ? `${clientId} already belongs to another project`
        : "",
    ...extra,
  });

  it("is listed read-only, drawn in the projects card, and says it writes nothing", async () => {
    const tools = await withClient(
      async (client) => (await client.listTools()).tools,
    );
    const onboard = tools.find((tool) => tool.name === "buffalo.onboard");
    expect(onboard?.annotations).toMatchObject({
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
    });
    expect(onboard?._meta).toEqual(
      tools.find((tool) => tool.name === "buffalo.project")?._meta,
    );
    expect(onboard?.description).toMatch(
      /^Read-only: writes nothing\. Call it first/u,
    );
    expect(onboard?.description).toContain("really has");
    expect(
      tools.find((tool) => tool.name === "buffalo.start")?.description,
    ).toContain("Call buffalo.onboard first");
  });

  it("sends the candidates to the plan, orders them by push, and spells out each step's call", async () => {
    const sent: unknown[] = [];
    connectedWith(
      vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
        const request = new Request(input, init);
        expect(new URL(request.url).pathname).toBe("/api/projects/plan");
        expect(request.method).toBe("POST");
        sent.push(await request.json());
        return Response.json({
          candidates: [
            candidate("ana/old", "new", { pushedAt: "2026-01-01T00:00:00Z" }),
            candidate("ana/live", "yours"),
            candidate("ana/fresh", "new", { pushedAt: "2026-12-10T00:00:00Z" }),
            candidate("kiln/shared", "taken"),
          ],
          projects: [{ id: "p-live", name: "Live", team: null }],
          teams: [],
          wants: ["build"],
        });
      }),
    );
    const result = await withClient((client) =>
      client.callTool({
        name: "buffalo.onboard",
        arguments: {
          candidates: [
            {
              clientId: "ana/old",
              name: "Old",
              repo: "ana/old",
              pushedAt: "2026-01-01T00:00:00Z",
            },
            { clientId: "ana/live", name: "Live", repo: "ana/live" },
            {
              clientId: "ana/fresh",
              name: "Fresh",
              repo: "ana/fresh",
              pushedAt: "2026-12-10T00:00:00Z",
            },
            { clientId: "kiln/shared", name: "Shared", repo: "kiln/shared" },
          ],
        },
      }),
    );
    expect(result.isError ?? false).toBe(false);
    expect(sent).toHaveLength(1);
    const { candidates, steps, next, wants } = read(result);
    expect(candidates.map((c) => c.clientId)).toEqual([
      "ana/fresh",
      "ana/old",
      "ana/live",
      "kiln/shared",
    ]);
    expect(candidates[3]?.note).toContain("join link");
    expect(candidates[3]?.hint).toContain(
      `buffalo.team_ask { kind: "join", link }`,
    );
    expect(wants).toEqual(["build"]);
    expect(steps.map((step) => [step.id, step.done])).toEqual([
      ["projects", false],
      ["team", false],
      ["put-in", false],
    ]);
    // By id only: each name is said once, in candidates.
    expect(steps[0]?.choices).toEqual(["ana/fresh", "ana/old"]);
    expect(steps[0]?.says).toContain("one or two they are working on now");
    // Nothing is picked for the person: sent as it is, the call is refused.
    expect(steps[0]?.call).toEqual({
      tool: "buffalo.start",
      arguments: { projects: [] },
    });
    expect(steps[0]?.says).toContain("never pick for them");
    expect(steps[1]?.says).toContain(`kind: "start", name, projectIds`);
    expect(steps[1]?.says).toContain(`kind: "join", link`);
    expect(next).toMatch(/^Next: the projects step \(steps\[0\]/u);
    expect(next).not.toContain("ana/");
  });

  it("offers the five newest, sets look-alikes aside with why, and never sends fork or archived on", async () => {
    const sent: unknown[] = [];
    const names = [
      "ana/ana",
      "ana/forked",
      "ana/shelved",
      "ana/Live",
      "ana/test",
      "ana/kiln",
      "kiln.example",
      "ana/a",
      "ana/b",
      "ana/c",
      "ana/d",
      "ana/e",
    ];
    connectedWith(
      vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
        sent.push(await new Request(input, init).json());
        return Response.json({
          candidates: names.map((name, index) => ({
            ...candidate(name, "new", {
              pushedAt: `2026-12-${String(28 - index).padStart(2, "0")}T00:00:00Z`,
            }),
            name: name.split("/").at(-1)?.replace(".example", "") ?? name,
          })),
          projects: [{ id: "p-live", name: "live", team: null }],
          teams: [],
          wants: [],
        });
      }),
    );
    const result = await withClient((client) =>
      client.callTool({
        name: "buffalo.onboard",
        arguments: {
          candidates: names.map((name) => ({
            clientId: name,
            name,
            fork: name === "ana/forked",
            archived: name === "ana/shelved",
          })),
        },
      }),
    );
    expect(result.isError ?? false).toBe(false);
    expect(JSON.stringify(sent)).not.toMatch(/"fork"|"archived"/u);
    const { candidates, steps } = read(result);
    const aside = new Map(
      candidates.flatMap((c) =>
        z.string().safeParse(c.setAside).success
          ? [[c.clientId, c.note] as const]
          : [],
      ),
    );
    expect(Object.fromEntries(aside)).toEqual({
      "ana/ana": "A GitHub profile repo, not a project.",
      "ana/forked": "A fork of someone else's repo.",
      "ana/shelved": "Archived on GitHub.",
      "ana/Live": expect.stringContaining("Same name as their project live"),
      "ana/test": "A placeholder name.",
      "kiln.example": expect.stringContaining("Same name as ana/kiln"),
    });
    expect(steps[0]?.choices).toEqual([
      "ana/kiln",
      "ana/a",
      "ana/b",
      "ana/c",
      "ana/d",
    ]);
    expect(steps[0]?.says).toContain("6 set aside");
    expect(steps[0]?.says).toContain("1 older wait");
  });

  it("with nothing here and nothing sent, the projects step is open and asks for one thing", async () => {
    connectedWith(
      vi.fn(async () =>
        Response.json({ candidates: [], projects: [], teams: [], wants: [] }),
      ),
    );
    const result = await withClient((client) =>
      client.callTool({ name: "buffalo.onboard", arguments: {} }),
    );
    const { steps, next } = read(result);
    expect(steps[0]).toMatchObject({ id: "projects", done: false });
    expect(steps[0]?.says).toContain("what they are working on now");
    expect(next).toMatch(/^Next: the projects step/u);
  });

  it("with a project and no team, says it is set up and that a team is optional", async () => {
    connectedWith(
      vi.fn(async () =>
        Response.json({
          candidates: [],
          projects: [{ id: "p1", name: "Kiln", team: null }],
          teams: [],
          wants: [],
        }),
      ),
    );
    const result = await withClient((client) =>
      client.callTool({ name: "buffalo.onboard", arguments: {} }),
    );
    expect(read(result).next).toMatch(/^Set up: nothing more is needed/u);
  });

  it("with no candidates reads the state, and on a team names the put-in call", async () => {
    connectedWith(
      vi.fn(async () =>
        Response.json({
          candidates: [],
          projects: [
            { id: "p1", name: "Live", team: { id: "t1", name: "Kiln" } },
            { id: "p2", name: "Tool", team: null },
            { id: "p3", name: "My Project", team: null },
          ],
          teams: [
            {
              id: "t1",
              name: "Kiln",
              role: "owner",
              link: "https://buffaloprojects.com/projects?team=t1",
            },
          ],
          wants: [],
        }),
      ),
    );
    const result = await withClient((client) =>
      client.callTool({ name: "buffalo.onboard", arguments: {} }),
    );
    const { steps, next, leftovers } = read(result);
    expect(leftovers).toEqual([{ ids: ["p3"], why: "A placeholder name." }]);
    expect(steps[0]?.says).toContain("3 here already");
    expect(steps.map((step) => [step.id, step.done])).toEqual([
      ["projects", true],
      ["team", true],
      ["put-in", false],
    ]);
    expect(steps[2]?.call).toEqual({
      tool: "buffalo.team_ask",
      arguments: { kind: "put-in", teamId: "t1", projectIds: [] },
    });
    // The placeholder is not offered, and no name is repeated in the step.
    expect(steps[2]?.choices).toEqual(["p2"]);
    expect(steps[2]?.says).not.toContain("Tool");
    expect(steps[2]?.says).toContain("never pick for them");
    expect(next).toMatch(/^Next: the put-in step/u);
  });
});
