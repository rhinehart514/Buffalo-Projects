// @vitest-environment node

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { describe, expect, it } from "vitest";
import { z } from "zod";

import { createPublicMcpServer } from "./publicServer";

import { listOpenFunding } from "@/funding/catalog";
import { searchFundingMcpOutputSchema } from "@/funding/search";
import { todayIso } from "@/time/buffaloDate";

const textBlocks = z.array(z.object({ type: z.string(), text: z.string() }));

/** tools/call on the composed public server, as /mcp builds it per request. */
async function getProgram(
  args: { programId: string; apply?: boolean },
  today: string,
) {
  const [clientTransport, serverTransport] =
    InMemoryTransport.createLinkedPair();
  const server = createPublicMcpServer({ events: { today: () => today } });
  const client = new Client({
    name: "funding-protocol-test",
    version: "0.0.0",
  });
  try {
    await Promise.all([
      server.connect(serverTransport),
      client.connect(clientTransport),
    ]);
    const result = await client.callTool({
      name: "search_funding",
      arguments: args,
    });
    return {
      isError: result.isError === true,
      answer: result.isError
        ? null
        : searchFundingMcpOutputSchema.parse(result.structuredContent),
      text: textBlocks.parse(result.content)[0]?.text ?? "",
    };
  } finally {
    await Promise.all([client.close(), server.close()]);
  }
}

describe("search_funding with programId over tools/call", () => {
  const today = todayIso();
  // A rolling program never closes on a date, so the committed catalog keeps one open.
  const rolling = listOpenFunding(today).find(
    (program) => program.status === "rolling",
  );

  it("returns one open program by id or page URL, each fact with its quote", async () => {
    expect(rolling).toBeDefined();
    const byId = await getProgram({ programId: rolling!.id }, today);
    expect(byId.isError).toBe(false);
    expect(byId.answer?.program).toMatchObject({
      id: rolling!.id,
      name: rolling!.name,
      sourceUrl: rolling!.sourceUrl,
      url: expect.stringContaining(
        `/funding/${encodeURIComponent(rolling!.id)}`,
      ),
    });
    expect(
      byId.answer?.program?.facts.every((fact) => fact.quote.length > 0),
    ).toBe(true);
    expect(byId.answer?.guidance).toContain("applies for no one");
    // The text block carries the same answer for clients that ignore structuredContent.
    expect(searchFundingMcpOutputSchema.parse(JSON.parse(byId.text))).toEqual(
      byId.answer,
    );

    const byUrl = await getProgram(
      { programId: `https://buffaloprojects.com/funding/${rolling!.id}` },
      today,
    );
    expect(byUrl.answer?.program?.id).toBe(rolling!.id);
  });

  it("answers null for an id it does not have, and refuses extra arguments", async () => {
    const missing = await getProgram({ programId: "no-such-program" }, today);
    expect(missing.isError).toBe(false);
    expect(missing.answer?.program).toBeNull();

    const extra = await getProgram(
      { programId: rolling!.id, apply: true },
      today,
    );
    expect(extra.isError).toBe(true);
  });

  it("answers null once a program's deadline has passed", async () => {
    const dated = listOpenFunding(today).find(
      (program) => program.status === "deadline" && program.deadline,
    );
    if (!dated?.deadline) {
      return;
    }
    const after = new Date(`${dated.deadline}T12:00:00Z`);
    after.setUTCDate(after.getUTCDate() + 1);
    const closed = await getProgram(
      { programId: dated.id },
      after.toISOString().slice(0, 10),
    );
    expect(closed.answer?.program).toBeNull();
  });
});
