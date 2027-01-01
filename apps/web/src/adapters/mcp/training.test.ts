// @vitest-environment node

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { describe, expect, it } from "vitest";

import { createPublicMcpServer } from "./publicServer";

import { findTraining } from "@/training/capability";
import { listApprenticeships } from "@/training/catalog";

const TODAY = "2027-01-06";

/** The composed public server, as /mcp builds it per request, over the protocol. */
async function ask(args: Record<string, string | number>) {
  const [clientTransport, serverTransport] =
    InMemoryTransport.createLinkedPair();
  const server = createPublicMcpServer({ events: { today: () => TODAY } });
  const client = new Client({ name: "training-test", version: "0.0.0" });
  try {
    await Promise.all([
      server.connect(serverTransport),
      client.connect(clientTransport),
    ]);
    const result = await client.callTool({
      name: findTraining.name,
      arguments: args,
    });
    return findTraining.output.parse(result.structuredContent);
  } finally {
    await Promise.all([client.close(), server.close()]);
  }
}

describe("find_training over tools/call", () => {
  it("answers with the apprenticeships the page shows as open", async () => {
    const { programs, total } = await ask({
      kind: "apprenticeship",
      status: "open",
      limit: 50,
    });
    const shown = listApprenticeships(TODAY).filter(
      ({ applications }) => applications.state === "open",
    );
    expect(total).toBe(shown.length);
    expect(programs.map(({ id }) => id)).toEqual(shown.map(({ id }) => id));
    expect(programs[0]?.applications?.quotes.length).toBeGreaterThan(0);
  });

  it.each(["welding", "become an electrician", "nurse aide", "Olean", "CDL"])(
    "finds something for %s",
    async (query) => {
      expect((await ask({ query })).total).toBeGreaterThan(0);
    },
  );

  it("says which words it let go", async () => {
    const { relaxed } = await ask({ query: "underwater welding" });
    expect(relaxed).toEqual({
      droppedWords: "underwater",
      keptWords: "welding",
    });
  });
});
