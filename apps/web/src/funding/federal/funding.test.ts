import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { describe, expect, it } from "vitest";

import { FIXTURE_FUNDING_SNAPSHOT } from "./__fixtures__/snapshot";
import {
  fundingWindow,
  grantsGovDate,
  readOpenSmallBusinessCalls,
  readWnySmallBusinessAwards,
  type FundingFetch,
} from "./fetchers";
import { registerFederalFundingMcpTools } from "./mcp";
import {
  callsForBuilders,
  callTier,
  filterCalls,
  joinCalls,
  summarize,
} from "./model";
import { loadFundingSnapshot } from "./read";

function answering(
  route: (url: string, requestBody: string) => object,
): FundingFetch {
  return async (url, init) => {
    const body = route(url, init.body);
    return body instanceof Error
      ? { ok: false, status: 503, json: async () => ({}) }
      : { ok: true, status: 200, json: async () => body };
  };
}

describe("funding window", () => {
  it("covers the current federal fiscal year and the two before it", () => {
    expect(fundingWindow(new Date("2026-12-06T12:00:00Z"))).toEqual({
      from: "2024-10-01",
      to: "2026-12-06",
    });
    expect(fundingWindow(new Date("2026-09-30T12:00:00Z")).from).toBe(
      "2023-10-01",
    );
  });
});

describe("Grants.gov", () => {
  it("reads MM/DD/YYYY and refuses anything else", () => {
    expect(grantsGovDate("01/07/2028")).toBe("2028-01-07");
    expect(grantsGovDate("")).toBeNull();
    expect(grantsGovDate("2028-01-07")).toBeNull();
  });

  it("refuses a partial page rather than pass it off as every call", async () => {
    const fetcher = answering(() => ({
      errorcode: 0,
      data: {
        hitCount: 3,
        oppHits: [
          {
            id: "1",
            number: "A",
            title: "One",
            agency: "NSF",
            oppStatus: "posted",
            closeDate: "01/01/2027",
          },
        ],
      },
    }));
    await expect(readOpenSmallBusinessCalls(fetcher)).rejects.toThrow(
      "returned 1 of 3",
    );
  });
});

describe("USAspending awards", () => {
  it("keeps the source's figures, links the award and shortens long descriptions", async () => {
    const fetcher = answering((url, body) => {
      expect(url).toContain("spending_by_award");
      expect(body).toContain('"sort":"Award Amount"');
      return {
        results: [
          {
            "Award ID": "2527792",
            "Recipient Name": "FIXTURE CHEM INC.",
            "Award Amount": 305000,
            "Awarding Agency": "National Science Foundation",
            Description: "X".repeat(400),
            "Start Date": "2025-10-01",
            "CFDA Number": "47.084",
            "Recipient Location": { city_name: "BUFFALO", county_name: "ERIE" },
            generated_internal_id: "ASST_NON_2527792_049",
          },
          { "Award ID": null, generated_internal_id: "skip" },
        ],
      };
    });
    const [award, ...rest] = await readWnySmallBusinessAwards(
      fetcher,
      { from: "2024-10-01", to: "2026-12-06" },
      "grant",
      5,
    );
    expect(rest).toEqual([]);
    expect(award).toMatchObject({
      recipient: "FIXTURE CHEM INC.",
      amountUsd: 305000,
      city: "Buffalo",
      county: "Erie",
      program: { code: "47.084" },
      url: "https://www.usaspending.gov/award/ASST_NON_2527792_049",
    });
    expect(award!.description.length).toBe(280);
  });
});

describe("the join", () => {
  it("credits a call only with programs that paid WNY, and ranks small-business wins first", () => {
    const calls = joinCalls(
      [
        {
          id: "a",
          number: "A",
          title: "Paid anyone",
          agency: "NIH",
          status: "posted",
          openDate: null,
          closeDate: "2027-01-01",
          assistanceListings: ["93.855", "93.855"],
        },
        {
          id: "b",
          number: "B",
          title: "Paid small business",
          agency: "DOE",
          status: "posted",
          openDate: null,
          closeDate: "2027-06-01",
          assistanceListings: ["81.049", "99.999"],
        },
      ],
      {
        all: [
          { code: "93.855", name: "Infectious", amountUsd: 10 },
          { code: "81.049", name: "Science", amountUsd: 5 },
        ],
        smallBusiness: [{ code: "81.049", name: "Science", amountUsd: 3 }],
      },
    );
    expect(calls[0]!.assistanceListings).toEqual(["93.855"]);
    expect(calls[0]!.wny.anyRecipientUsd).toBe(10);
    expect(callTier(calls[1]!)).toBe("small-business-wins");
    expect(filterCalls(calls, {}, "2026-12-06").map((call) => call.id)).toEqual(
      ["b", "a"],
    );
  });

  it("drops a call whose stated deadline has passed and counts only open ones", () => {
    const open = filterCalls(
      FIXTURE_FUNDING_SNAPSHOT.calls,
      { tier: "all" },
      "2026-12-06",
    );
    expect(open.map((call) => call.id)).not.toContain("102");
    expect(summarize(FIXTURE_FUNDING_SNAPSHOT, "2026-12-06")).toMatchObject({
      openCalls: 3,
      wnyWinCalls: 2,
      smallBusinessWinCalls: 1,
    });
  });

  it("puts a call titled for small businesses ahead of a sooner deadline in the same tier", () => {
    const base = FIXTURE_FUNDING_SNAPSHOT.calls[0]!;
    const ranked = filterCalls(
      [
        {
          ...base,
          id: "r01",
          title: "Research project (R01)",
          closeDate: "2027-01-01",
        },
        {
          ...base,
          id: "sbir",
          title: "Parent SBIR (R43/R44)",
          closeDate: "2027-04-05",
        },
      ],
      {},
      "2026-12-06",
    );
    expect(ranked.map((call) => call.id)).toEqual(["sbir", "r01"]);
  });

  it("keeps calls for builders by title, small business ones first", () => {
    const [base] = FIXTURE_FUNDING_SNAPSHOT.calls;
    const titled = (title: string, closeDate: string) => ({
      ...base!,
      title,
      closeDate,
    });
    expect(
      callsForBuilders([
        titled(
          "Residential Services for Unaccompanied Alien Children",
          "2027-01-04",
        ),
        titled(
          "Focused Technology Research and Development (R01 Clinical Trial Not Allowed)",
          "2027-01-07",
        ),
        titled("Foundational Research in Robotics (FRR)", "2027-01-10"),
        titled(
          "Frontier Advancement in Scalable Technologies for Energy Resilience (FASTER)",
          "2027-01-08",
        ),
        titled(
          "NIH Small Business Technology Transfer Grant (Parent STTR [R41/R42] Clinical Trial Optional)",
          "2027-04-05",
        ),
      ]).map((call) => call.title.slice(0, 12)),
    ).toEqual(["NIH Small Bu", "Frontier Adv", "Foundational"]);
  });

  it("matches every word of a query", () => {
    const calls = filterCalls(
      FIXTURE_FUNDING_SNAPSHOT.calls,
      { tier: "all", query: "battery energy" },
      "2026-12-06",
    );
    expect(calls.map((call) => call.id)).toEqual(["100"]);
  });
});

describe("one read", () => {
  it("publishes the source that answered and says which one did not", async () => {
    const fetcher = answering((url) => {
      if (url.includes("grants.gov")) {
        return new Error("down");
      }
      if (url.includes("spending_by_category")) {
        return {
          results: [{ code: "81.049", name: "Science", amount: 5 }],
          page_metadata: { hasNext: false },
        };
      }
      return { results: [] };
    });
    const snapshot = await loadFundingSnapshot(
      fetcher,
      new Date("2026-12-06T12:00:00Z"),
    );
    expect(snapshot.sources.map((source) => [source.id, source.ok])).toEqual([
      ["usaspending", true],
      ["grantsGov", false],
    ]);
    expect(snapshot.calls).toEqual([]);
    expect(snapshot.grantPrograms).toHaveLength(1);
  });
});

describe("find_funding_calls", () => {
  async function callTool(args: {
    buyers?: boolean;
    query?: string;
    by?: "agency" | "industry";
  }) {
    const server = new McpServer({ name: "federal-test", version: "0.0.0" });
    registerFederalFundingMcpTools(server, {
      read: async () => FIXTURE_FUNDING_SNAPSHOT,
      today: () => "2026-12-06",
    });
    const [clientTransport, serverTransport] =
      InMemoryTransport.createLinkedPair();
    const client = new Client({ name: "federal-client", version: "1.0.0" });
    await Promise.all([
      server.connect(serverTransport),
      client.connect(clientTransport),
    ]);
    try {
      const { tools } = await client.listTools();
      const result = await client.callTool({
        name: "find_funding_calls",
        arguments: args,
      });
      return { tools, result };
    } finally {
      await client.close();
    }
  }

  it("is the only federal tool, and without buyers answers calls with no buyers key", async () => {
    const { tools, result } = await callTool({});
    expect(tools.map((tool) => tool.name)).toEqual(["find_funding_calls"]);
    expect(result.isError).not.toBe(true);
    expect(result.structuredContent).toMatchObject({ total: 2 });
    expect(result.structuredContent).not.toHaveProperty("buyers");
  });

  it("with buyers: true lists buyers by industry with SAM.gov links and the largest awards", async () => {
    const { result } = await callTool({ buyers: true, query: "computer" });
    expect(result.isError).not.toBe(true);
    // SAFETY: the SDK validated structuredContent against the tool's outputSchema.
    const structured = result.structuredContent as {
      calls: unknown[];
      buyers: {
        by: string;
        buyers: { openSolicitationsUrl: string }[];
        largestAwards: { recipient: string }[];
      };
    };
    expect(structured.calls).toEqual([]);
    expect(structured.buyers.by).toBe("industry");
    expect(structured.buyers.buyers).toHaveLength(1);
    expect(structured.buyers.buyers[0]?.openSolicitationsUrl).toContain(
      "sam.gov",
    );
    expect(structured.buyers.largestAwards[0]?.recipient).toBe(
      "FIXTURE SOFTWARE LLC",
    );
    const byAgency = await callTool({ buyers: true, by: "agency" });
    expect(byAgency.result.structuredContent).toMatchObject({
      buyers: { by: "agency" },
    });
  });
});
