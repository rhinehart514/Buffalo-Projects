import { describe, expect, it } from "vitest";
import { z } from "zod";

import { handlePublicMcpRequest } from "./handler";
import {
  leanSchema,
  leanToolListBody,
  shallowOutputSchema,
} from "./leanToolList";
import { createPublicMcpServer } from "./publicServer";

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
    const response = await handlePublicMcpRequest(request, {
      enforceRateLimit: async () => ({ allowed: true }),
      createServer: () => createPublicMcpServer(),
    });
    const text = await response.text();
    const body = JSON.parse(text);
    const tools: { name: string; description: string; inputSchema: object }[] =
      body.result.tools;
    expect(tools.length).toBeGreaterThan(15);
    expect(text).not.toContain("[02468][048]");
    expect(text).not.toContain('"$schema"');
    const search = tools.find((tool) => tool.name === "search_jobs");
    expect(JSON.stringify(search?.inputSchema)).toContain("in plain language");
    // Agents load the whole list every turn: keep it inside a small budget.
    expect(text.length).toBeLessThan(60_000);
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
            additionalProperties: false,
          },
        },
        total: { type: "integer", description: "How many matched." },
      },
      required: ["jobs", "total"],
      additionalProperties: false,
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
      additionalProperties: false,
    });
  });
});
