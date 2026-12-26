// @vitest-environment node

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { openKernel } from "./all";

import {
  indexItem,
  indexItemFromAnswer,
} from "../../app/(public)/places-to-sell/placeItems";
import { GET } from "../../app/api/places-to-sell/route";

import { createPublicMcpServer } from "@/adapters/mcp/publicServer";
import { findPlacesToSell } from "@/selling/capability";
import { listSellingPlaces } from "@/selling/catalog";

const NAME = "find_places_to_sell";

/** The same question with the gate off, then on. */
async function bothWays<T>(ask: () => Promise<T>): Promise<[T, T]> {
  vi.stubEnv("CAPABILITIES_OPEN", "");
  const before = await ask();
  vi.stubEnv("CAPABILITIES_OPEN", NAME);
  return [before, await ask()];
}

afterEach(() => vi.unstubAllEnvs());

const content = z.array(z.object({ text: z.string() }));

/** Text as what it holds: only the order of its fields may differ. */
function read(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

const QUESTIONS: readonly Record<string, string | number>[] = [
  {},
  { limit: 50 },
  { query: "candles" },
  { query: "handmade", makes: "crafts", kind: "market", town: "Buffalo" },
  { town: "Nowhere", makes: "food" },
  { query: "zebra saddles" },
  { status: "taking", limit: 3 },
  { placeId: "no-such-place" },
  { kind: "bakery" },
  { limit: 0 },
  { city: "Buffalo" },
];

describe("places to sell, either way", () => {
  it.each(QUESTIONS)("answers HTTP the same for %j", async (question) => {
    const params = new URLSearchParams(
      Object.entries(question).map(([key, value]) => [key, String(value)]),
    );
    const [before, after] = await bothWays(async () => {
      const response = await GET(
        new Request(`https://buffaloprojects.com/api/places-to-sell?${params}`),
      );
      return {
        status: response.status,
        cache: response.headers.get("cache-control"),
        vary: response.headers.get("vary"),
        body: await response.json(),
      };
    });
    expect(after).toEqual(before);
  });

  it("gives the page the same rows", async () => {
    vi.stubEnv("CAPABILITIES_OPEN", NAME);
    const { output } = await openKernel().call(findPlacesToSell, { limit: 50 });
    expect(output.places.map(indexItemFromAnswer)).toEqual(
      listSellingPlaces().map(indexItem),
    );
  });

  it("is the same tool, and says the same thing, over MCP", async () => {
    const [before, after] = await bothWays(async () => {
      const [mine, theirs] = InMemoryTransport.createLinkedPair();
      const server = createPublicMcpServer({
        events: { today: () => "2026-12-26" },
      });
      const client = new Client({ name: "parity", version: "0.0.0" });
      await Promise.all([server.connect(theirs), client.connect(mine)]);
      try {
        return {
          tools: await client.listTools(),
          answers: await Promise.all(
            QUESTIONS.map(async (question) => {
              const answer = await client.callTool({
                name: NAME,
                arguments: question,
              });
              return {
                ...answer,
                content: content
                  .parse(answer.content)
                  .map(({ text }) => read(text)),
              };
            }),
          ),
        };
      } finally {
        await Promise.all([client.close(), server.close()]);
      }
    });
    expect(after).toEqual(before);
  });
});
