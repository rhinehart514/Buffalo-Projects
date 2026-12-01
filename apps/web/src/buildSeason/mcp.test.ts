import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { describe, expect, it } from "vitest";

import {
  registerVisionMcpTool,
  VISION_MCP_TOOL,
  visionForAgents,
  visionMcpOutputSchema,
} from "@/buildSeason/mcp";
import {
  BUILD_SEASON_PIECE_IDS,
  BUILD_SEASON_PIECE_STAGES,
} from "@/buildSeason/pieces";

async function connect(today: string) {
  const server = new McpServer({ name: "vision-test", version: "0.0.0" });
  registerVisionMcpTool(server, { today: () => today });
  const [clientTransport, serverTransport] =
    InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "vision-test-client", version: "1.0.0" });
  await Promise.all([
    server.connect(serverTransport),
    client.connect(clientTransport),
  ]);
  return client;
}

describe("vision MCP tool", () => {
  it("is a read-only tool that takes no input", async () => {
    const client = await connect("2026-11-01");
    const { tools } = await client.listTools();
    expect(tools.map((tool) => tool.name)).toEqual([VISION_MCP_TOOL]);
    expect(tools[0]?.annotations?.readOnlyHint).toBe(true);
    expect(tools[0]?.annotations?.destructiveHint).toBe(false);
    expect(tools[0]?.description).not.toMatch(/Build Season/u);
    await client.close();
  });

  it("returns every piece with the stage the vision page shows", async () => {
    const client = await connect("2026-11-01");
    const result = await client.callTool({
      name: VISION_MCP_TOOL,
      arguments: {},
    });
    const output = visionMcpOutputSchema.parse(result.structuredContent);
    expect(output.url).toBe("https://buffaloprojects.com/about#building");
    expect(output.pieces.map((piece) => piece.id)).toEqual([
      ...BUILD_SEASON_PIECE_IDS,
    ]);
    for (const piece of output.pieces) {
      expect(piece.stage).toBe(BUILD_SEASON_PIECE_STAGES[piece.id]);
      expect(piece.url).toBe(`https://buffaloprojects.com/about#${piece.id}`);
    }
    expect(output.formerNames).toContain("Build Season");
    await client.close();
  });

  it("lists the next three Tuesday nights and skips holiday weeks", () => {
    const output = visionForAgents("2026-11-20");
    expect(output.weeklyNights.day).toBe("Tuesday");
    expect(output.weeklyNights.hours).toBe("6–9 pm");
    // Thanksgiving week (Nov 24) is skipped.
    expect(output.weeklyNights.nextNights).toEqual([
      "2026-12-01",
      "2026-12-08",
      "2026-12-15",
    ]);
  });

  it("never claims to sign anyone up or take personal details", () => {
    const output = visionForAgents("2026-11-01");
    expect(output.guidance.signups).toMatch(/signs no one up/u);
    expect(output.updates.url).toBe("https://buffaloprojects.com/about#list");
  });
});
