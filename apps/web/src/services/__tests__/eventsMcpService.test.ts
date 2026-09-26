import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";

import { publicJsonSchema } from "@/composition/publicSchemas";
import { EVENT_FEEDS } from "@/events/feeds";
import { getEventsSnapshot } from "@/events/publicIndex";
import {
  createEventsMcpServer,
  searchEventsMcpOutputSchema,
} from "@/services/eventsMcpService";

// The live snapshot changes daily, so these tests assert shape and
// consistency, never counts.
let client: Client;

beforeEach(async () => {
  const [clientTransport, serverTransport] =
    InMemoryTransport.createLinkedPair();
  client = new Client({ name: "events-test-client", version: "1.0.0" });
  await Promise.all([
    createEventsMcpServer().connect(serverTransport),
    client.connect(clientTransport),
  ]);
  // Listing tools makes the SDK client validate every structuredContent
  // against the tool's advertised outputSchema.
  await client.listTools();
});

afterEach(async () => {
  await client.close();
});

describe("events MCP over the live snapshot", () => {
  it("returns live events that satisfy the output and published schemas", async () => {
    const validator = z.fromJSONSchema(publicJsonSchema("event.json")!);
    const result = await client.callTool({
      name: "search_events",
      arguments: { limit: 50 },
    });
    const output = searchEventsMcpOutputSchema.parse(result.structuredContent);

    expect(output.events.length).toBeGreaterThan(0);
    expect(output.pagination.totalMatching).toBeLessThanOrEqual(
      getEventsSnapshot().events.length,
    );
    for (const event of output.events) {
      expect(validator.safeParse(event).success).toBe(true);
    }
    const dates = output.events.map((event) => event.nextDate ?? "");
    expect(dates).toEqual([...dates].sort());
  });

  it("round-trips every searched id through get_event", async () => {
    const search = searchEventsMcpOutputSchema.parse(
      (await client.callTool({ name: "search_events", arguments: {} }))
        .structuredContent,
    );
    for (const { id } of search.events) {
      const result = await client.callTool({
        name: "get_event",
        arguments: { id },
      });
      expect(result.structuredContent).toMatchObject({ event: { id } });
    }
  });

  it("lists every snapshot source run and configured feed", async () => {
    const result = await client.callTool({
      name: "list_event_sources",
      arguments: {},
    });

    expect(result.structuredContent).toMatchObject({
      checkedAt: getEventsSnapshot().generatedAt,
      coverage: getEventsSnapshot().coverage,
      sources: getEventsSnapshot().sourceRuns,
    });
    expect(
      z
        .object({ feeds: z.array(z.object({ id: z.string() })) })
        .parse(result.structuredContent)
        .feeds.map((feed) => feed.id),
    ).toEqual(EVENT_FEEDS.map((feed) => feed.id));
  });
});
