import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { describe, expect, it } from "vitest";

import catalogJson from "./catalog.json";
import {
  getOpenFunding,
  listOpenFunding,
  searchFunding,
  takesNoEquity,
} from "./catalog";
import {
  fundingCatalogSchema,
  fundingProgramSchema,
  type FundingProgram,
} from "./contracts";
import {
  GET_FUNDING_TOOL,
  getFundingMcpOutputSchema,
  registerFundingMcpTools,
  SEARCH_FUNDING_TOOL,
  searchFundingMcpOutputSchema,
} from "./mcp";

const base = {
  organizer: { name: "Fixture Fund", url: "https://fixture.example/" },
  summary: "A fixture program.",
  sourceUrl: "https://fixture.example/program",
  applyUrl: "https://fixture.example/apply",
  opensAt: null,
  checkedAt: "2026-12-07",
} as const;

const eligibility = {
  field: "eligibility",
  text: "Companies in Western New York.",
  quote: "open to companies in Western New York",
} as const;

const PROGRAMS: FundingProgram[] = [
  {
    ...base,
    id: "rolling-loan",
    name: "Rolling Loan",
    kind: "loan",
    status: "rolling",
    deadline: null,
    facts: [eligibility],
  },
  {
    ...base,
    id: "spring-grant",
    name: "Spring Grant",
    kind: "grant",
    status: "deadline",
    deadline: "2027-03-01",
    facts: [
      eligibility,
      {
        field: "equity",
        text: "No equity taken.",
        quote: "we take no equity in your company",
      },
    ],
  },
  {
    ...base,
    id: "winter-pitch",
    name: "Winter Pitch Night",
    kind: "competition",
    status: "deadline",
    deadline: "2026-12-15",
    facts: [eligibility],
  },
  {
    ...base,
    id: "closed-accelerator",
    name: "Closed Accelerator",
    kind: "accelerator",
    status: "deadline",
    deadline: "2026-11-30",
    facts: [eligibility],
  },
  {
    ...base,
    id: "next-cohort",
    name: "Next Cohort",
    kind: "accelerator",
    status: "upcoming",
    deadline: null,
    opensAt: "2027-01-15",
    facts: [eligibility],
  },
];

describe("funding catalog", () => {
  it("keeps the published catalog inside its contract", () => {
    expect(() => fundingCatalogSchema.parse(catalogJson)).not.toThrow();
  });

  it("requires a quoted eligibility fact and a stated deadline", () => {
    const missingEligibility = fundingProgramSchema.safeParse({
      ...PROGRAMS[0],
      facts: [
        { field: "award", text: "Up to $10,000.", quote: "up to $10,000" },
      ],
    });
    expect(missingEligibility.success).toBe(false);
    const missingDeadline = fundingProgramSchema.safeParse({
      ...PROGRAMS[1],
      deadline: null,
    });
    expect(missingDeadline.success).toBe(false);
  });

  it("drops a program the day after its deadline and orders the rest by urgency", () => {
    expect(listOpenFunding("2026-12-07", PROGRAMS).map((p) => p.id)).toEqual([
      "winter-pitch",
      "spring-grant",
      "rolling-loan",
      "next-cohort",
    ]);
    expect(getOpenFunding("closed-accelerator", "2026-12-07", PROGRAMS)).toBe(
      null,
    );
    expect(getOpenFunding("winter-pitch", "2026-12-15", PROGRAMS)?.id).toBe(
      "winter-pitch",
    );
    expect(getOpenFunding("winter-pitch", "2026-12-16", PROGRAMS)).toBe(null);
  });

  it("filters by words, kind, deadline and a stated no-equity line", () => {
    const today = "2026-12-07";
    expect(searchFunding({ query: "pitch" }, today, PROGRAMS)).toHaveLength(1);
    expect(
      searchFunding({ kind: "accelerator" }, today, PROGRAMS).map((p) => p.id),
    ).toEqual(["next-cohort"]);
    expect(
      searchFunding({ deadlineBefore: "2026-12-31" }, today, PROGRAMS).map(
        (p) => p.id,
      ),
    ).toEqual(["winter-pitch"]);
    expect(
      searchFunding({ noEquity: true }, today, PROGRAMS).map((p) => p.id),
    ).toEqual(["spring-grant"]);
    expect(takesNoEquity(PROGRAMS[0]!)).toBe(false);
  });
});

async function connect() {
  const server = new McpServer({ name: "funding-test", version: "0.0.0" });
  registerFundingMcpTools(server, {
    today: () => "2026-12-07",
    programs: PROGRAMS,
  });
  const [clientTransport, serverTransport] =
    InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "funding-client", version: "1.0.0" });
  await Promise.all([
    server.connect(serverTransport),
    client.connect(clientTransport),
  ]);
  return client;
}

describe("funding MCP tools", () => {
  it("registers two read-only tools", async () => {
    const client = await connect();
    const { tools } = await client.listTools();
    expect(tools.map((tool) => tool.name).sort()).toEqual(
      [GET_FUNDING_TOOL, SEARCH_FUNDING_TOOL].sort(),
    );
    for (const tool of tools) {
      expect(tool.annotations?.readOnlyHint).toBe(true);
      expect(tool.annotations?.destructiveHint).toBe(false);
    }
    await client.close();
  });

  it("searches open programs with their quotes, source and page", async () => {
    const client = await connect();
    const result = await client.callTool({
      name: SEARCH_FUNDING_TOOL,
      arguments: { noEquity: true },
    });
    const output = searchFundingMcpOutputSchema.parse(result.structuredContent);
    expect(output.total).toBe(1);
    expect(output.programs[0]).toMatchObject({
      id: "spring-grant",
      noEquityStated: true,
      url: "https://buffaloprojects.com/funding/spring-grant",
      sourceUrl: "https://fixture.example/program",
    });
    expect(output.programs[0]?.facts[1]?.quote).toBe(
      "we take no equity in your company",
    );
    expect(output.guidance).toMatch(/applies for no one/u);
    await client.close();
  });

  it("reads one program by id or page URL, and null once it closed", async () => {
    const client = await connect();
    const byUrl = await client.callTool({
      name: GET_FUNDING_TOOL,
      arguments: { id: "https://buffaloprojects.com/funding/rolling-loan" },
    });
    expect(
      getFundingMcpOutputSchema.parse(byUrl.structuredContent).program?.id,
    ).toBe("rolling-loan");
    const closed = await client.callTool({
      name: GET_FUNDING_TOOL,
      arguments: { id: "closed-accelerator" },
    });
    expect(
      getFundingMcpOutputSchema.parse(closed.structuredContent).program,
    ).toBe(null);
    await client.close();
  });

  it("rejects unknown arguments", async () => {
    const client = await connect();
    const result = await client.callTool({
      name: SEARCH_FUNDING_TOOL,
      arguments: { resume: "private" },
    });
    expect(result.isError).toBe(true);
    await client.close();
  });
});

describe("funding source check", () => {
  it("finds a quote however the page wraps, encodes or curls it", async () => {
    const { checkFundingQuotes } = await import("./sourceCheck");
    const html = `<html><head><style>p{}</style><script>var x="no equity"</script></head>
      <body><p>We&nbsp;take <b>no equity</b> in your
      company &mdash; it&#8217;s open to companies in Western New York.</p></body></html>`;
    const program = {
      ...PROGRAMS[1]!,
      facts: [
        {
          field: "equity",
          text: "No equity taken.",
          quote: "We take no equity in your company - it’s open",
        },
        { field: "award", text: "Up to $50,000.", quote: "up to $50,000" },
      ],
    } satisfies FundingProgram;
    expect(checkFundingQuotes(program, html, "2026-12-07")).toEqual({
      id: "spring-grant",
      missing: ["up to $50,000"],
      closed: false,
    });
    expect(checkFundingQuotes(PROGRAMS[3]!, html, "2026-12-07").closed).toBe(
      true,
    );
  });
});
