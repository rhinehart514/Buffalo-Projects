import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { FUNDING_TOOL_NAMES } from "./fundingTools.js";
import { RECORD_TOOL_NAMES } from "./recordTools.js";
import { createProjectRecordMcpServer } from "./servers.js";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

async function withClient<T>(run: (client: Client) => Promise<T>): Promise<T> {
  const [clientTransport, serverTransport] =
    InMemoryTransport.createLinkedPair();
  const server = createProjectRecordMcpServer();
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
  it("list five record tools plus funding, with honest annotations", async () => {
    const tools = await withClient(
      async (client) => (await client.listTools()).tools,
    );
    const names: readonly string[] = RECORD_TOOL_NAMES;
    // The record and funding, nothing else: no scanner or legacy project tools.
    expect(tools.map((tool) => tool.name).sort()).toEqual(
      [...names, ...FUNDING_TOOL_NAMES].sort(),
    );
    const record = tools.filter((tool) => names.includes(tool.name));
    expect(record).toHaveLength(5);
    expect(tools).toHaveLength(6);
    expect(
      record.find((t) => t.name === "buffalo.project")?.annotations,
    ).toMatchObject({ readOnlyHint: true });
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
        /Ask first|briefVersion|boundar|board|loop|inbox|buffalo\.(portfolio|loop|inbox|hand|propose|ask)\b/iu,
      );
    }
    for (const tool of tools) {
      expect(Object.keys(tool.inputSchema.properties ?? {})).not.toContain(
        "briefVersion",
      );
    }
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
    expect(text).toContain('\\"changesCursor\\": \\"c1\\"');
    expect(text).not.toMatch(/briefVersion|board/u);
    expect(paths.sort()).toEqual([
      "/api/projects/p1",
      "/api/projects/p1/brief",
      "/api/projects/p1/changes",
    ]);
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
    expect(text(result)).toContain("https://buffaloprojects.com/check");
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
            "https://buffaloprojects.com/sources?connect=plausible&project=p1",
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
      "sources?connect=plausible&project=p1",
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
