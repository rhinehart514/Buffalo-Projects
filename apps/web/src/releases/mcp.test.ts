// @vitest-environment node

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { describe, expect, it } from "vitest";
import { z } from "zod";

import { RELEASES_RESOURCE } from "./mcp";

import { createPublicMcpServer } from "../../app/mcp/publicServer";

describe("buffalo://releases on the public MCP", () => {
  it("says the run in the words agents already read", () => {
    expect(RELEASES_RESOURCE.metadata.description).toContain(
      "One release every weekday from Dec 18, 2026 to Jan 1, 2027:",
    );
  });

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
          run: z.object({ days: z.number() }),
          releases: z.array(
            z.object({
              day: z.number(),
              items: z.array(
                z.object({ title: z.string(), agents: z.string() }),
              ),
            }),
          ),
        })
        .parse(JSON.parse(content.text));
      expect(body.run.days).toBe(11);
      expect(body.releases.map((release) => release.day)).toEqual([1]);
    } finally {
      await client.close();
      await server.close();
    }
  });
});
