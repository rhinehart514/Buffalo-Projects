import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { describe, expect, it } from "vitest";

import { listOpenFunding } from "@/funding/catalog";
import {
  registerFundingMcpTools,
  SEARCH_FUNDING_TOOL,
  searchFundingMcpOutputSchema,
} from "@/funding/mcp";

const TODAY = "2026-12-08";

interface SearchArgs {
  readonly query?: string;
  readonly kind?: string;
  readonly limit?: number;
}

async function search(args: SearchArgs) {
  const server = new McpServer({ name: "funding-test", version: "0.0.0" });
  registerFundingMcpTools(server, { today: () => TODAY });
  const [clientTransport, serverTransport] =
    InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "funding-test-client", version: "1.0.0" });
  await Promise.all([
    server.connect(serverTransport),
    client.connect(clientTransport),
  ]);
  const result = await client.callTool({
    name: SEARCH_FUNDING_TOOL,
    arguments: { ...args },
  });
  await client.close();
  return {
    result,
    output: searchFundingMcpOutputSchema.parse(result.structuredContent),
  };
}

describe("search_funding", () => {
  it("drops words no program mentions, keeps other filters, and says so", async () => {
    const open = listOpenFunding(TODAY);
    expect(open.length).toBeGreaterThan(0);

    const { output } = await search({ query: "zzqxv hardware" });
    expect(output.total).toBe(open.length);
    expect(output.relaxed).toMatchObject({
      droppedWords: "zzqxv hardware",
      note: expect.stringContaining("check_funding_fit"),
    });

    const kind = open[0]!.kind;
    const filtered = await search({ query: "zzqxv", kind });
    expect(filtered.output.programs.every((p) => p.kind === kind)).toBe(true);
  });

  it("does not relax a search whose words matched", async () => {
    const name = listOpenFunding(TODAY)[0]!.name.split(/\s+/u)[0]!;
    const { output } = await search({ query: name });
    expect(output.total).toBeGreaterThan(0);
    expect(output.relaxed).toBeNull();
  });

  it("caps an oversized limit instead of rejecting it", async () => {
    const { result, output } = await search({ limit: 500 });
    expect(result.isError).toBeFalsy();
    expect(output.programs.length).toBeLessThanOrEqual(50);
  });
});
