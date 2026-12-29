import { describe, expect, it } from "vitest";

import { awardRange } from "@/funding/amount";
import { getOpenFunding, listOpenFunding } from "@/funding/catalog";
import { checkFundingFit, searchFunding } from "@/funding/capability";
import { checkFundingFitMcpOutputSchema } from "@/funding/fitAnswer";
import { givesNeed, splitByNeed } from "@/funding/need";
import { searchFundingMcpOutputSchema } from "@/funding/search";
import { agentWith } from "@/test/capabilityMcp";

const TODAY = "2026-12-08";

interface SearchArgs {
  readonly query?: string;
  readonly kind?: string;
  readonly limit?: number;
  readonly amount?: number;
}

async function search(args: SearchArgs) {
  const client = await agentWith([searchFunding, checkFundingFit], TODAY);
  const result = await client.callTool({
    name: searchFunding.name,
    arguments: { ...args },
  });
  await client.close();
  return {
    result,
    output: searchFundingMcpOutputSchema.parse(result.structuredContent),
  };
}

describe("search_funding", () => {
  it("answers an amount with who states it, who to ask and how many don't", async () => {
    const { output } = await search({ amount: 60_000, limit: 50 });
    expect(output.total).toBe(output.programs.length);
    expect(output.total).toBeGreaterThan(0);
    for (const { id } of output.programs) {
      const range = awardRange(getOpenFunding(id, TODAY)!);
      expect(givesNeed(range, 60_000)).toBe("gives");
    }
    const { gives, another, unsaid } = splitByNeed(
      listOpenFunding(TODAY),
      60_000,
      awardRange,
    );
    expect(output.total).toBe(gives.length);
    expect(output.doesntSay).toHaveLength(unsaid.length);
    expect(output.guidance).toContain(`${another.length} state only less`);
    expect((await search({})).output.doesntSay).toBeUndefined();
  });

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

  it("keeps the words some program does use", async () => {
    const { output } = await search({ query: "zzqxv grants" });
    expect(output.relaxed).toMatchObject({
      keptWords: "grants",
      droppedWords: "zzqxv",
    });
    expect(output.total).toBeGreaterThan(0);
    expect(output.total).toBe((await search({ query: "grant" })).output.total);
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

describe("check_funding_fit with a heading", () => {
  it("returns the route there, with stated amounts per kind and the question that decides the most", async () => {
    const client = await agentWith([searchFunding, checkFundingFit], TODAY);
    const listed = await client.listTools();
    const tool = listed.tools.find((t) => t.name === checkFundingFit.name);
    expect(JSON.stringify(tool?.inputSchema)).toContain("heading");

    const result = await client.callTool({
      name: checkFundingFit.name,
      arguments: { heading: "money" },
    });
    const plain = await client.callTool({
      name: checkFundingFit.name,
      arguments: {},
    });
    await client.close();

    const { route, programs, counts } = checkFundingFitMcpOutputSchema.parse(
      result.structuredContent,
    );
    // Nothing is known, so nothing is met; what to read first is its own list.
    expect(counts.open).toBe(0);
    expect(route?.meetsStatedRules).toEqual([]);
    expect(route?.checkFirst.length).toBeGreaterThan(0);
    for (const stop of route?.checkFirst ?? []) {
      expect(stop.alsoOnTheirPage.every((each) => each.quote)).toBe(true);
    }
    expect(programs[0]?.fit.state).toBe("check");
    expect(route?.heading).toBe("money");
    for (const stop of route?.meetsStatedRules ?? []) {
      // Every amount is the organizer's own: it stands in their quote.
      if (stop.statedAward) {
        expect(stop.statedAward.quote).toContain(stop.statedAward.said);
      }
    }
    expect(route?.statedTotals.every((t) => t.kind !== "programs")).toBe(true);
    expect(route?.showThePerson).toContain("heading=money");
    expect(route?.showThePerson).not.toMatch(/\beligible\b(?!")/u);
    expect(
      checkFundingFitMcpOutputSchema.parse(plain.structuredContent).route,
    ).toBeNull();
  });
});
