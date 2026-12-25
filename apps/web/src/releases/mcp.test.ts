// @vitest-environment node

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { describe, expect, it } from "vitest";
import { z } from "zod";

import { createPublicMcpServer } from "@/adapters/mcp/publicServer";

describe("buffalo://releases on the public MCP", () => {
  it("is listed, and reads back only the releases live today", async () => {
    const server = createPublicMcpServer({
      events: { today: () => "2026-12-18" },
    });
    const client = new Client({ name: "fixture", version: "1" });
    const [serverTransport, clientTransport] =
      InMemoryTransport.createLinkedPair();
    try {
      await server.connect(serverTransport);
      await client.connect(clientTransport);
      const { resources } = await client.listResources();
      expect(resources.map((resource) => resource.uri)).toContain(
        "buffalo://releases",
      );
      const read = await client.readResource({ uri: "buffalo://releases" });
      const content = read.contents[0];
      if (!content || !("text" in content)) {
        throw new Error("Releases must be a text resource");
      }
      const body = z
        .object({
          releases: z.array(
            z.object({
              date: z.string(),
              items: z.array(
                z.object({ title: z.string(), agents: z.string() }),
              ),
            }),
          ),
        })
        .parse(JSON.parse(content.text));
      expect(body.releases.map((release) => release.date)).toEqual([
        "2026-12-18",
      ]);
      expect(body.releases[0]?.items.length).toBeGreaterThan(0);
    } finally {
      await client.close();
      await server.close();
    }
  });
});
