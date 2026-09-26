import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { afterEach, describe, expect, it } from "vitest";
import { z } from "zod";

import { discoveryOutputSchema } from "./contracts";
import { inspectContext } from "./context";
import { discover } from "./discover";
import { registerIntelligenceTools } from "./mcp";
import { fixtureInput, fixtureReader, fixtureTime } from "./tests/fixtures";

const cleanup: (() => Promise<void>)[] = [];
async function connect(enabled = true) {
  const server = new McpServer({
    name: "buffalo-intelligence-contract-fixture",
    version: "1.0.0",
  });
  server.registerTool(
    "existing_read",
    { inputSchema: z.object({}), annotations: { readOnlyHint: true } },
    async () => ({
      content: [{ type: "text", text: "Existing contract remains" }],
    }),
  );
  const reader = fixtureReader();
  registerIntelligenceTools(server, {
    enabled,
    discover: (input) => discover(input, { reader, now: () => fixtureTime }),
    inspect: (input) => inspectContext(input, reader, fixtureTime),
  });
  const client = new Client({ name: "contract-test-client", version: "1.0.0" });
  const [clientTransport, serverTransport] =
    InMemoryTransport.createLinkedPair();
  await server.connect(serverTransport);
  await client.connect(clientTransport);
  cleanup.push(async () => {
    await client.close();
    await server.close();
  });
  return client;
}
afterEach(async () => {
  await Promise.all(cleanup.splice(0).map((close) => close()));
});
describe("real MCP SDK journeys", () => {
  it("preserves existing tools when the feature is off", async () => {
    const client = await connect(false);
    expect((await client.listTools()).tools.map((tool) => tool.name)).toEqual([
      "existing_read",
    ]);
  });
  it("lists only read-only intelligence tools without private writes", async () => {
    const client = await connect();
    const tools = (await client.listTools()).tools;
    expect(tools.map((tool) => tool.name)).toEqual([
      "existing_read",
      "inspect_buffalo_context",
      "discover_buffalo",
    ]);
    expect(
      tools
        .filter((tool) => tool.name !== "existing_read")
        .every(
          (tool) =>
            tool.annotations?.readOnlyHint &&
            tool.annotations.destructiveHint === false,
        ),
    ).toBe(true);
    expect(JSON.stringify(tools)).not.toContain("save_intent");
    const discovery = tools.find((tool) => tool.name === "discover_buffalo");
    expect(discovery?.description).toContain("internal judgment provider");
    expect(JSON.stringify(discovery?.inputSchema)).toContain(
      "allowExternalProcessing",
    );
    expect(tools.some((tool) => tool.name.includes("jev"))).toBe(false);
  });
  it("runs discovery through the protocol and returns the same core contract", async () => {
    const client = await connect();
    const result = await client.callTool({
      name: "discover_buffalo",
      arguments: fixtureInput,
    });
    expect(result.isError).not.toBe(true);
    const output = discoveryOutputSchema.parse(result.structuredContent);
    const direct = await discover(fixtureInput, {
      reader: fixtureReader(),
      now: () => fixtureTime,
    });
    expect(output.matches).toEqual(direct.matches);
    expect(output.mode).toBe("baseline");
  });
  it("supports inspect after discover without escalating authority", async () => {
    const client = await connect();
    const found = discoveryOutputSchema.parse(
      (
        await client.callTool({
          name: "discover_buffalo",
          arguments: fixtureInput,
        })
      ).structuredContent,
    );
    const result = await client.callTool({
      name: "inspect_buffalo_context",
      arguments: { id: found.matches[0]!.record.id },
    });
    expect(result.isError).not.toBe(true);
    expect(
      z
        .object({ record: z.object({ id: z.string() }) })
        .parse(result.structuredContent).record.id,
    ).toBe(found.matches[0]!.record.id);
    expect(JSON.stringify(result)).not.toContain("ownerId");
  });
  it("rejects invalid tool input at the SDK boundary", async () => {
    const client = await connect();
    const result = await client.callTool({
      name: "discover_buffalo",
      arguments: { request: "CAD", limit: 500, ownerId: "victim" },
    });
    expect(result.isError).toBe(true);
  });
});
