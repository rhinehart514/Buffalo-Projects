import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { afterEach, describe, expect, it, vi } from "vitest";

import { RECORD_TOOL_NAMES } from "./recordTools.js";
import { createBuffaloMcpServer } from "./server.js";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

async function withClient<T>(run: (client: Client) => Promise<T>): Promise<T> {
  const [clientTransport, serverTransport] =
    InMemoryTransport.createLinkedPair();
  const server = createBuffaloMcpServer({ localTools: false });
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
  it("stay off unless the record is turned on for this server", async () => {
    const names = await withClient(async (client) =>
      (await client.listTools()).tools.map((tool) => tool.name),
    );
    expect(names).not.toContain("buffalo.portfolio");
  });

  it("list eleven tools with honest annotations when turned on", async () => {
    vi.stubEnv("BUFFALO_PROJECT_RECORD", "1");
    const tools = await withClient(
      async (client) => (await client.listTools()).tools,
    );
    const names: readonly string[] = RECORD_TOOL_NAMES;
    const record = tools.filter((tool) => names.includes(tool.name));
    expect(record).toHaveLength(11);
    expect(
      record.find((t) => t.name === "buffalo.portfolio")?.annotations,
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
      expect(tool.description).toContain("watch, report, work, act");
    }
    expect(
      record.find((t) => t.name === "buffalo.inbox")?.annotations,
    ).toMatchObject({ readOnlyHint: true });
  });

  it("send a write to the record with the agent's key and return the per-event outcome", async () => {
    vi.stubEnv("BUFFALO_PROJECT_RECORD", "1");
    vi.stubEnv("BUFFALO_TOKEN", "bpk_koda01.secretsecretsecretsecret");
    vi.stubEnv("BUFFALO_API_URL", "https://buffaloprojects.com");
    const fetchMock = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        const request = new Request(input, init);
        expect(new URL(request.url).pathname).toBe("/api/projects/p1/events");
        expect(request.headers.get("authorization")).toBe(
          "Bearer bpk_koda01.secretsecretsecretsecret",
        );
        expect(await request.json()).toEqual({
          events: [
            {
              clientId: "run-7",
              kind: "finding",
              title: "Checkout returns 500",
            },
          ],
        });
        return Response.json({
          results: [
            { id: "e1", clientId: "run-7", outcome: "recorded", loopId: "e1" },
          ],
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
            {
              clientId: "run-7",
              kind: "finding",
              title: "Checkout returns 500",
            },
          ],
        },
      }),
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(result.content)).toContain("recorded");
  });

  it("reject a malformed event before anything leaves the machine", async () => {
    vi.stubEnv("BUFFALO_PROJECT_RECORD", "1");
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

  it("hand an open item to a person's agent as an assign action", async () => {
    vi.stubEnv("BUFFALO_PROJECT_RECORD", "1");
    vi.stubEnv("BUFFALO_TOKEN", "bpk_koda01.secretsecretsecretsecret");
    vi.stubEnv("BUFFALO_API_URL", "https://buffaloprojects.com");
    const fetchMock = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        const request = new Request(input, init);
        expect(request.method).toBe("POST");
        expect(new URL(request.url).pathname).toBe("/api/projects/p1/loops/l1");
        expect(await request.json()).toEqual({
          action: "assign",
          to: { holderId: "noah", label: "koda" },
        });
        return Response.json({ loop: { id: "l1" } });
      },
    );
    vi.stubGlobal("fetch", fetchMock);
    const result = await withClient((client) =>
      client.callTool({
        name: "buffalo.hand",
        arguments: {
          projectId: "p1",
          loopId: "l1",
          to: { holderId: "noah", label: "koda" },
        },
      }),
    );
    expect(result.isError).toBeFalsy();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("start a skill run on a group with a schedule", async () => {
    vi.stubEnv("BUFFALO_PROJECT_RECORD", "1");
    vi.stubEnv("BUFFALO_TOKEN", "bpk_koda01.secretsecretsecretsecret");
    vi.stubEnv("BUFFALO_API_URL", "https://buffaloprojects.com");
    const fetchMock = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        const request = new Request(input, init);
        expect(new URL(request.url).pathname).toBe("/api/projects/runs");
        expect(await request.json()).toEqual({
          skill: "seo",
          runner: { holderId: "jacob", label: "koda" },
          target: { group: "Web" },
          every: "day",
        });
        return Response.json({ run: { id: "r1" } }, { status: 201 });
      },
    );
    vi.stubGlobal("fetch", fetchMock);
    const result = await withClient((client) =>
      client.callTool({
        name: "buffalo.run",
        arguments: {
          skill: "seo",
          runner: { holderId: "jacob", label: "koda" },
          target: { group: "Web" },
          every: "day",
        },
      }),
    );
    expect(result.isError).toBeFalsy();
    expect(JSON.stringify(result.content)).toContain("r1");
  });

  it("refuse a run with no target before anything leaves the machine", async () => {
    vi.stubEnv("BUFFALO_PROJECT_RECORD", "1");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const result = await withClient((client) =>
      client.callTool({
        name: "buffalo.run",
        arguments: { skill: "seo", runner: { holderId: "j", label: "k" } },
      }),
    );
    expect(result.isError).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
