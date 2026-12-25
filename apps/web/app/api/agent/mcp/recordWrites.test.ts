// @vitest-environment node

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import type { Json } from "buffalo-projects-mcp/servers";
import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { createPublicMcpServer } from "@/adapters/mcp/publicServer";

const KEY = "bpk_koda01.secretsecretsecretsecret";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

interface Sent {
  readonly method: string;
  readonly path: string;
  readonly authorization: string | null;
  readonly body: Json;
}

/** Stub the site's record API: every request is kept, and `answer` replies. */
function stubRecordApi(answer: Json): Sent[] {
  vi.stubEnv("BUFFALO_TOKEN", KEY);
  vi.stubEnv("BUFFALO_BASE_URL", "https://buffaloprojects.com");
  const sent: Sent[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const request = new Request(input, init);
      const text = await request.text();
      sent.push({
        method: request.method,
        path: new URL(request.url).pathname,
        authorization: request.headers.get("authorization"),
        body: text ? z.json().parse(JSON.parse(text)) : null,
      });
      return Response.json(answer);
    }),
  );
  return sent;
}

/** tools/call on the server /api/agent/mcp builds for a key. */
async function callTool(name: string, args: { [key: string]: Json }) {
  const [clientTransport, serverTransport] =
    InMemoryTransport.createLinkedPair();
  const server = createPublicMcpServer({ record: true });
  const client = new Client({ name: "record-writes-test", version: "0.0.0" });
  try {
    await Promise.all([
      server.connect(serverTransport),
      client.connect(clientTransport),
    ]);
    return await client.callTool({ name, arguments: args });
  } finally {
    await Promise.all([client.close(), server.close()]);
  }
}

const textBlocks = z.array(z.object({ type: z.string(), text: z.string() }));

/** The tool's answer: its last text block, as JSON. */
function answerOf(result: Awaited<ReturnType<typeof callTool>>): Json {
  const blocks = textBlocks.parse(result.content);
  return z.json().parse(JSON.parse(blocks[blocks.length - 1]?.text ?? "null"));
}

describe("buffalo.attach over tools/call", () => {
  it("posts the source to the project with the key, read publicly when the record reads it itself", async () => {
    const answer = {
      source: { id: "s1", kind: "repo", ref: "owner/name" },
      history: "read",
    };
    const sent = stubRecordApi(answer);
    const result = await callTool("buffalo.attach", {
      projectId: "p1",
      kind: "repo",
      ref: "owner/name",
      label: "The repo",
    });
    expect(result.isError).toBeFalsy();
    expect(sent).toEqual([
      {
        method: "POST",
        path: "/api/projects/p1/sources",
        authorization: `Bearer ${KEY}`,
        body: {
          kind: "repo",
          ref: "owner/name",
          label: "The repo",
          countsPublicly: true,
        },
      },
    ]);
    expect(answerOf(result)).toEqual(answer);
  });

  it("keeps a source the record cannot read itself off the public charts", async () => {
    const sent = stubRecordApi({ source: { id: "s2" }, history: null });
    await callTool("buffalo.attach", {
      projectId: "p1",
      kind: "doc",
      ref: "https://docs.example.com/plan",
    });
    expect(sent[0]?.body).toMatchObject({ kind: "doc", countsPublicly: false });
  });

  it("refuses an unknown kind before anything is sent", async () => {
    const sent = stubRecordApi({});
    const result = await callTool("buffalo.attach", {
      projectId: "p1",
      kind: "bank-account",
      ref: "x",
    });
    expect(result.isError).toBe(true);
    expect(sent).toEqual([]);
  });
});

describe("buffalo.update over tools/call", () => {
  it("patches the name and line at the revision the agent read", async () => {
    const answer = { project: { id: "p1", name: "Kit", revision: 4 } };
    const sent = stubRecordApi(answer);
    const result = await callTool("buffalo.update", {
      projectId: "p1",
      expectedRevision: 3,
      name: "Kit",
      line: "A home kit",
    });
    expect(result.isError).toBeFalsy();
    expect(sent).toEqual([
      {
        method: "PATCH",
        path: "/api/projects/p1",
        authorization: `Bearer ${KEY}`,
        body: { expectedRevision: 3, name: "Kit", line: "A home kit" },
      },
    ]);
    expect(answerOf(result)).toEqual(answer);
  });

  it("never sends a status: only a person moves a project to the back burner", async () => {
    const sent = stubRecordApi({ project: { id: "p1", revision: 3 } });
    // The listed schema has no status; the server drops it before the call.
    await callTool("buffalo.update", {
      projectId: "p1",
      expectedRevision: 3,
      status: "paused",
    });
    expect(sent.map((request) => request.body)).toEqual([
      { expectedRevision: 3 },
    ]);
  });

  it("needs the revision it read", async () => {
    const sent = stubRecordApi({});
    const result = await callTool("buffalo.update", {
      projectId: "p1",
      name: "Kit",
    });
    expect(result.isError).toBe(true);
    expect(sent).toEqual([]);
  });
});
