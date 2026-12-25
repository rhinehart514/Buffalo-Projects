import type { Tool } from "@modelcontextprotocol/sdk/types.js";
import { AjvJsonSchemaValidator } from "@modelcontextprotocol/sdk/validation/ajv";
import { describe, expect, it } from "vitest";
import { z } from "zod";

import { createAgentMcpPostHandler } from "./endpoint";

import { signedInMcp } from "@/test/signedInMcp";
import {
  asksForToolList,
  leanSchema,
  leanToolListBody,
  shallowOutputSchema,
  sharedDefinitions,
} from "./leanToolList";
import { createPublicMcpServer } from "./publicServer";

import type { ActorGrant } from "@/projectRecord/core";

describe("leanSchema", () => {
  it("drops what a format already says and keeps every meaning", () => {
    const schema = z.toJSONSchema(
      z.object({
        title: z.string().describe("The job title."),
        pattern: z.string(),
        postedAt: z.iso.date().nullable().describe("When it was posted."),
        count: z.number().int(),
        kind: z.enum(["job", "internship"]),
      }),
    );
    const lean = JSON.stringify(leanSchema(JSON.parse(JSON.stringify(schema))));

    expect(lean).not.toContain("$schema");
    expect(lean).not.toContain("[02468][048]");
    expect(lean).not.toContain(String(Number.MAX_SAFE_INTEGER));
    expect(lean).toContain('"format":"date"');
    expect(lean).toContain("The job title.");
    expect(lean).toContain("When it was posted.");
    expect(lean).toContain('"enum":["job","internship"]');
    // Property names that look like keywords stay.
    expect(Object.keys(JSON.parse(lean).properties)).toEqual([
      "title",
      "pattern",
      "postedAt",
      "count",
      "kind",
    ]);
    expect(JSON.parse(lean).required).toEqual(schema.required);
  });

  it("leaves a body that is not a tools/list result alone", () => {
    expect(leanToolListBody("not json")).toBe("not json");
    const error = '{"jsonrpc":"2.0","id":1,"error":{"code":-1,"message":"x"}}';
    expect(leanToolListBody(error)).toBe(error);
  });
});

describe("public tools/list", () => {
  it("drops date regexes and $schema but keeps tools and descriptions", async () => {
    const request = new Request("https://buffaloprojects.com/mcp", {
      method: "POST",
      headers: {
        Accept: "application/json, text/event-stream",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
    });
    const response = await signedInMcp(request, {
      limitIp: async () => ({ allowed: true }),
      createServer: () => createPublicMcpServer(),
    });
    const text = await response.text();
    const body = JSON.parse(text);
    const tools: { name: string; description: string; inputSchema: object }[] =
      body.result.tools;
    expect(tools.length).toBeGreaterThan(15);
    // Agents load the whole list every turn: keep it inside a small budget.
    expect(text.length).toBeLessThan(60_000);
    expect(text).not.toContain("[02468][048]");
    expect(text).not.toContain('"$schema"');
    const search = tools.find((tool) => tool.name === "search_jobs");
    expect(JSON.stringify(search?.inputSchema)).toContain("in plain language");
  });
});

describe("sharedDefinitions", () => {
  it("writes a repeated shape once and points at it, leaving properties maps alone", () => {
    const fact = {
      type: "object",
      properties: {
        quote: { anyOf: [{ type: "string" }, { type: "null" }] },
        origin: { type: "string", enum: ["source-field", "description"] },
      },
      required: ["quote", "origin"],
    };
    const shared = sharedDefinitions({
      type: "object",
      properties: {
        pay: fact,
        deadline: fact,
        skills: { type: "array", items: fact },
      },
    });
    const text = JSON.stringify(shared);
    expect(text.match(/source-field/gu)).toHaveLength(1);
    expect(shared).toMatchObject({
      properties: {
        pay: { $ref: "#/$defs/s0" },
        deadline: { $ref: "#/$defs/s0" },
        skills: { items: { $ref: "#/$defs/s0" } },
      },
      $defs: { s0: fact },
    });
    const validator = new AjvJsonSchemaValidator().getValidator(
      // SAFETY: sharedDefinitions returns the schema object it was given, rewritten.
      shared as Record<string, unknown>,
    );
    const answer = { quote: null, origin: "description" };
    expect(
      validator({ pay: answer, deadline: answer, skills: [answer] }).valid,
    ).toBe(true);
    expect(validator({ pay: { quote: 1, origin: "x" } }).valid).toBe(false);
  });

  it("knows a tools/list request from anything else", () => {
    expect(
      asksForToolList('{"jsonrpc":"2.0","id":1,"method":"tools/list"}'),
    ).toBe(true);
    expect(
      asksForToolList('{"jsonrpc":"2.0","id":1,"method":"tools/call"}'),
    ).toBe(false);
    expect(asksForToolList("[]")).toBe(false);
    expect(asksForToolList("nope")).toBe(false);
  });
});

const listRequest = (url: string, headers: Record<string, string> = {}) =>
  new Request(url, {
    method: "POST",
    headers: {
      Accept: "application/json, text/event-stream",
      "Content-Type": "application/json",
      ...headers,
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
  });

describe("the keyed tools/list", () => {
  it("is as lean as the public one, and every leaned output schema still compiles and holds a real answer", async () => {
    const keyed = createAgentMcpPostHandler({
      limitIp: async () => ({ allowed: true }),
      limit: async () => ({ allowed: true }),
      authenticate: async (): Promise<ActorGrant> => ({
        actor: {
          kind: "agent",
          keyId: "k1",
          holderId: "uid-1",
          label: "Claude",
        },
        principalId: "uid-1",
        scopes: ["read"],
        projectIds: null,
      }),
      createServer: () => createPublicMcpServer({ record: true }),
      baseUrl: () => "https://buffaloprojects.com",
      recordCalls: async () => undefined,
    });
    const response = await keyed(
      listRequest("https://buffaloprojects.com/api/agent/mcp", {
        Authorization: "Bearer bpk_k1.secretsecretsecretsecret",
      }),
    );
    const text = await response.text();
    expect(text).not.toContain("[02468][048]");
    expect(text).not.toContain('"$schema"');
    const tools: Pick<Tool, "name" | "outputSchema">[] =
      JSON.parse(text).result.tools;
    expect(tools.some((tool) => tool.name === "buffalo.project")).toBe(true);
    expect(tools.some((tool) => tool.name === "search_jobs")).toBe(true);

    const validators = new AjvJsonSchemaValidator();
    for (const tool of tools) {
      if (tool.outputSchema) {
        expect(() => validators.getValidator(tool.outputSchema!)).not.toThrow();
      }
    }
    // A real search answer validates against the schema the client was given.
    const search = tools.find((tool) => tool.name === "search_jobs")!;
    // Top-level fields only: nested shape is in the answer, not the list.
    expect(Object.keys(search.outputSchema!.properties ?? {})).toContain(
      "jobs",
    );
    // 76K on 12/22, once limits, ids and output checks stopped repeating themselves.
    expect(text.length).toBeLessThan(80_000);
    const call = await signedInMcp(
      new Request("https://buffaloprojects.com/mcp", {
        method: "POST",
        headers: {
          Accept: "application/json, text/event-stream",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 2,
          method: "tools/call",
          params: { name: "search_jobs", arguments: { limit: 3 } },
        }),
      }),
      {
        limitIp: async () => ({ allowed: true }),
        createServer: () => createPublicMcpServer(),
      },
    );
    const answer = (await call.json()).result.structuredContent;
    const check = validators.getValidator(search.outputSchema!)(answer);
    expect(check.errorMessage).toBeUndefined();
    expect(check.valid).toBe(true);
  });
});

describe("shallowOutputSchema", () => {
  it("keeps top-level fields with their descriptions and drops nested shape", () => {
    const schema = {
      type: "object",
      properties: {
        jobs: {
          type: "array",
          description: "The openings.",
          items: {
            type: "object",
            properties: { title: { type: "string" } },
            required: ["title"],
          },
        },
        total: { type: "integer", description: "How many matched." },
      },
      required: ["jobs", "total"],
    };
    expect(shallowOutputSchema(schema)).toEqual({
      type: "object",
      properties: {
        jobs: {
          type: "array",
          description: "The openings.",
          items: { type: "object" },
        },
        total: { type: "integer", description: "How many matched." },
      },
      required: ["jobs", "total"],
    });
  });

  it("keeps one of several choices that read the same once shallow", () => {
    const row = (kind: string) => ({
      type: "object",
      properties: { kind: { type: "string", const: kind } },
    });
    const lean = shallowOutputSchema({
      type: "object",
      properties: {
        results: {
          type: "array",
          items: { oneOf: [row("job"), row("event")] },
        },
      },
    });
    expect(lean).toMatchObject({
      properties: { results: { items: { oneOf: [{ type: "object" }] } } },
    });
    const validator = new AjvJsonSchemaValidator().getValidator(
      // SAFETY: shallowOutputSchema returns the schema object it was given, cut down.
      lean as Record<string, unknown>,
    );
    expect(validator({ results: [{ kind: "job" }] }).valid).toBe(true);
  });
});

describe("a field that may be null", () => {
  it("says so in its type, with its own description, unless it is one of a list", () => {
    const nullable = (value: {
      type: string;
      format?: string;
      enum?: string[];
    }) => ({
      anyOf: [value, { type: "null" }],
    });
    const body = JSON.stringify({
      result: {
        tools: [
          {
            name: "t",
            outputSchema: {
              type: "object",
              properties: {
                day: {
                  ...nullable({ type: "string", format: "date" }),
                  description: "The day.",
                },
                place: nullable({ type: "object" }),
                kind: nullable({ type: "string", enum: ["job"] }),
              },
            },
          },
        ],
      },
    });
    expect(
      JSON.parse(leanToolListBody(body)).result.tools[0].outputSchema
        .properties,
    ).toEqual({
      day: {
        type: ["string", "null"],
        format: "date",
        description: "The day.",
      },
      place: { type: ["object", "null"] },
      kind: nullable({ type: "string", enum: ["job"] }),
    });
  });
});
