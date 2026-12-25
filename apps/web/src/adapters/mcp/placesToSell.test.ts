// @vitest-environment node

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { describe, expect, it } from "vitest";
import { z } from "zod";

import { createPublicMcpServer } from "./publicServer";

import { listSellingPlaces } from "@/selling/catalog";
import { FIND_PLACES_TO_SELL_TOOL } from "@/selling/mcp";
import { sellingSearchOutputSchema } from "@/selling/search";

const TODAY = "2026-12-25";
const textBlocks = z.array(z.object({ type: z.string(), text: z.string() }));

/** The composed public server, as /mcp builds it per request, over the protocol. */
async function withClient<Result>(run: (client: Client) => Promise<Result>) {
  const [clientTransport, serverTransport] =
    InMemoryTransport.createLinkedPair();
  const server = createPublicMcpServer({ events: { today: () => TODAY } });
  const client = new Client({
    name: "places-to-sell-protocol-test",
    version: "0.0.0",
  });
  try {
    await Promise.all([
      server.connect(serverTransport),
      client.connect(clientTransport),
    ]);
    return await run(client);
  } finally {
    await Promise.all([client.close(), server.close()]);
  }
}

async function findPlaces(args: Record<string, string | number | boolean>) {
  const result = await withClient((client) =>
    client.callTool({ name: FIND_PLACES_TO_SELL_TOOL, arguments: args }),
  );
  return {
    isError: result.isError === true,
    answer: result.isError
      ? null
      : sellingSearchOutputSchema.parse(result.structuredContent),
    text: textBlocks.parse(result.content)[0]?.text ?? "",
  };
}

describe("find_places_to_sell over tools/call", () => {
  const listed = listSellingPlaces(TODAY);

  it("is listed as a tool that only reads", async () => {
    const { tools } = await withClient((client) => client.listTools());
    const tool = tools.find(({ name }) => name === FIND_PLACES_TO_SELL_TOOL);
    expect(tool?.annotations).toMatchObject({
      readOnlyHint: true,
      destructiveHint: false,
    });
    expect(Object.keys(tool?.inputSchema.properties ?? {}).sort()).toEqual([
      "kind",
      "limit",
      "makes",
      "placeId",
      "query",
      "status",
      "town",
    ]);
  });

  it("answers with the page's list, in its order, every fact sourced", async () => {
    const { answer, text } = await findPlaces({ limit: 50 });
    expect(answer?.total).toBe(listed.length);
    expect(answer?.places.map((place) => place.id)).toEqual(
      listed.map((place) => place.id),
    );
    for (const place of answer?.places ?? []) {
      // A status is quoted, or it's "doesn't say".
      expect(place.statusSource === null, place.id).toBe(
        place.status === "doesnt-say",
      );
    }
    expect(answer?.guidance).toContain("never say a person qualifies");
    // The text block carries the same answer for clients that ignore structuredContent.
    expect(sellingSearchOutputSchema.parse(JSON.parse(text))).toEqual(answer);
  });

  it("loads one place by id or page URL, and null for one it doesn't have", async () => {
    const [first] = listed;
    const byId = await findPlaces({ placeId: first!.id });
    expect(byId.answer?.place?.name).toBe(first!.name);
    const byUrl = await findPlaces({ placeId: byId.answer!.place!.url });
    expect(byUrl.answer?.place).toEqual(byId.answer?.place);
    const missing = await findPlaces({ placeId: "no-such-place" });
    expect(missing).toMatchObject({ isError: false, answer: { place: null } });
  });

  it("refuses an argument it doesn't have", async () => {
    expect((await findPlaces({ kind: "market", apply: true })).isError).toBe(
      true,
    );
  });
});
