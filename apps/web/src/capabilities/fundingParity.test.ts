// @vitest-environment node

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createPublicMcpServer } from "@/adapters/mcp/publicServer";
import { searchFundingByNeed } from "@/funding/capability";
import { searchFundingMcpOutputSchema } from "@/funding/search";

const { name, output } = searchFundingByNeed;

async function withClient<T>(
  open: string,
  ask: (client: Client) => Promise<T>,
) {
  vi.stubEnv("CAPABILITIES_OPEN", open);
  const [mine, theirs] = InMemoryTransport.createLinkedPair();
  const server = createPublicMcpServer({
    events: { today: () => "2026-12-26" },
  });
  const client = new Client({ name: "parity", version: "0.0.0" });
  await Promise.all([server.connect(theirs), client.connect(mine)]);
  try {
    return await ask(client);
  } finally {
    await Promise.all([client.close(), server.close()]);
  }
}
const search = async (
  open: string,
  question: Record<string, string | number>,
) =>
  withClient(open, async (client) =>
    client.callTool({ name, arguments: question }),
  );

afterEach(() => vi.unstubAllEnvs());

describe("search_funding, either way", () => {
  it("is offered once, and takes an amount only when open", async () => {
    const tool = async (open: string) =>
      withClient(open, async (client) =>
        (await client.listTools()).tools.filter((each) => each.name === name),
      );
    const [off, on] = [await tool(""), await tool(name)];
    expect(off).toHaveLength(1);
    expect(on).toHaveLength(1);
    expect(off[0]?.inputSchema.properties).not.toHaveProperty("amount");
    expect(on[0]?.inputSchema.properties).toHaveProperty("amount");
  });

  it.each([
    {},
    { limit: 50 },
    { query: "food", kind: "loan" },
    { query: "zzqxv hardware" },
    { programId: "luminate-ny-cohort-10" },
    { programId: "gone" },
  ])("answers %j the same, without an amount", async (question) => {
    const [off, on] = [
      await search("", question),
      await search(name, question),
    ];
    expect(off.isError).toBeFalsy();
    expect(searchFundingMcpOutputSchema.parse(on.structuredContent)).toEqual(
      searchFundingMcpOutputSchema.parse(off.structuredContent),
    );
    // Off, nothing new leaks out.
    expect(JSON.stringify(off.structuredContent)).not.toContain('"gives"');
  });

  it("answers an amount with who states it, who to ask and how many don't", async () => {
    const all = output.parse(
      (await search(name, { limit: 50 })).structuredContent,
    );
    const { programs, total, amount } = output.parse(
      (await search(name, { amount: 60_000, limit: 50 })).structuredContent,
    );
    expect(total).toBe(programs.length);
    expect(
      programs.every(
        ({ gives }) => gives && gives.least <= 60_000 && gives.most >= 60_000,
      ),
    ).toBe(true);
    expect(total + amount!.doesntSay.length + amount!.statesAnother).toBe(
      all.total,
    );
  });
});
