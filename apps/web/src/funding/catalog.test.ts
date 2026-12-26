import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { describe, expect, it } from "vitest";

import catalogJson from "./catalog.json";
import {
  countFunding,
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
  CHECK_FUNDING_FIT_TOOL,
  checkFundingFitMcpOutputSchema,
  registerFundingMcpTools,
  SEARCH_FUNDING_TOOL,
} from "./mcp";
import { searchFundingMcpOutputSchema } from "./search";

const base = {
  organizer: { name: "Fixture Fund", url: "https://fixture.example/" },
  summary: "A fixture program.",
  sourceUrl: "https://fixture.example/program",
  applyUrl: "https://fixture.example/apply",
  opensAt: null,
  checkedAt: "2026-12-07",
  rules: [],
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

  it("opens an announced program on its day and drops it after it closes, with no edit", () => {
    const round = fundingProgramSchema.parse({
      ...PROGRAMS[4]!,
      opensAt: "2027-01-11",
      deadline: "2027-02-10",
    });
    const on = (day: string) => getOpenFunding("next-cohort", day, [round]);
    expect(on("2027-01-10")).toMatchObject({
      status: "upcoming",
      opensAt: "2027-01-11",
      deadline: "2027-02-10",
    });
    expect(on("2027-01-11")).toMatchObject({
      status: "deadline",
      opensAt: null,
      deadline: "2027-02-10",
    });
    expect(on("2027-02-10")).not.toBeNull();
    expect(on("2027-02-11")).toBeNull();
    expect(countFunding("2027-01-10", [round]).open).toBe(0);
    expect(countFunding("2027-01-11", [round]).open).toBe(1);
  });

  it("holds the FuzeHub round open from January 11 through February 10", () => {
    const id = "fuzehub-manufacturing-grants-2027-round-1";
    expect(getOpenFunding(id, "2027-01-10")?.status).toBe("upcoming");
    expect(getOpenFunding(id, "2027-01-11")).toMatchObject({
      status: "deadline",
      deadline: "2027-02-10",
    });
    expect(getOpenFunding(id, "2027-02-11")).toBeNull();
  });

  it("refuses an announced program whose dates can't open it", () => {
    const dated = (opensAt: string | null, deadline: string) =>
      fundingProgramSchema.safeParse({ ...PROGRAMS[4]!, opensAt, deadline })
        .success;
    expect(dated(null, "2027-02-10")).toBe(false);
    expect(dated("2027-02-11", "2027-02-10")).toBe(false);
    expect(
      fundingProgramSchema.safeParse({
        ...PROGRAMS[0]!,
        deadline: "2027-02-10",
      }).success,
    ).toBe(false);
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
      [CHECK_FUNDING_FIT_TOOL, SEARCH_FUNDING_TOOL].sort(),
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
      url: "https://buffaloprojects.com/funding/spring-grant?via=mcp",
      sourceUrl: "https://fixture.example/program",
    });
    expect(output.programs[0]?.facts[1]?.quote).toBe(
      "we take no equity in your company",
    );
    expect(output.guidance).toMatch(/applies for no one/u);
    expect(output.program).toBeUndefined();
    await client.close();
  });

  it("reads one program by id or page URL, and null once it closed", async () => {
    const client = await connect();
    const byUrl = await client.callTool({
      name: SEARCH_FUNDING_TOOL,
      arguments: {
        programId: "https://buffaloprojects.com/funding/rolling-loan",
      },
    });
    expect(
      searchFundingMcpOutputSchema.parse(byUrl.structuredContent).program?.id,
    ).toBe("rolling-loan");
    const closed = await client.callTool({
      name: SEARCH_FUNDING_TOOL,
      arguments: { programId: "closed-accelerator" },
    });
    expect(
      searchFundingMcpOutputSchema.parse(closed.structuredContent).program,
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

describe("funding fit", () => {
  const quote = "open to companies in Western New York";
  const local: FundingProgram = {
    ...PROGRAMS[1]!,
    id: "erie-small",
    rules: [
      { kind: "place", places: ["erie"], line: "Erie County only.", quote },
      { kind: "max-team", max: 5, line: "Five or fewer people.", quote },
    ],
  };

  it("rejects a rule whose quote isn't one of the program's facts", () => {
    expect(
      fundingProgramSchema.safeParse({
        ...local,
        rules: [{ kind: "mwbe", line: "MWBE only.", quote: "a quote nowhere" }],
      }).success,
    ).toBe(false);
  });

  it("is open only when every stated rule passes, and says which failed", async () => {
    const { fundingFit } = await import("./fit");
    expect(
      fundingFit(local, { place: "buffalo-city", team: "up-to-5" }).state,
    ).toBe("open");
    expect(fundingFit(local, { place: "buffalo-city" }).state).toBe("unknown");
    const out = fundingFit(local, { place: "niagara", team: "up-to-5" });
    expect(out.state).toBe("not-for-you");
    expect(out.checks.find((check) => check.state === "fail")?.line).toBe(
      "Erie County only.",
    );
    // A team range that straddles the limit stays a question, never a no.
    expect(
      fundingFit(
        { rules: [{ kind: "max-team", max: 9, line: "x", quote }] },
        { team: "6-9" },
      ).state,
    ).toBe("open");
    expect(
      fundingFit(
        { rules: [{ kind: "max-team", max: 7, line: "x", quote }] },
        { team: "6-9" },
      ).state,
    ).toBe("unknown");
  });

  it("reads upstate and statewide rules against WNY places", async () => {
    const { checkFundingRule } = await import("./fit");
    const upstate = {
      kind: "place",
      places: ["upstate-ny"],
      line: "x",
      quote,
    } as const;
    const statewide = {
      kind: "place",
      places: ["new-york"],
      line: "x",
      quote,
    } as const;
    expect(checkFundingRule(upstate, { place: "allegany" })).toBe("pass");
    expect(checkFundingRule(upstate, { place: "other-ny" })).toBe("unknown");
    expect(checkFundingRule(statewide, { place: "other-ny" })).toBe("pass");
    expect(checkFundingRule(statewide, { place: "outside-ny" })).toBe("fail");
  });

  it("puts what's open first and keeps the list's order inside each group", async () => {
    const { sortFundingByFit } = await import("./fit");
    const order = sortFundingByFit([PROGRAMS[0]!, local, PROGRAMS[2]!], {
      place: "niagara",
    }).map(({ program, fit }) => `${program.id}:${fit.state}`);
    expect(order).toEqual([
      "rolling-loan:check",
      "winter-pitch:check",
      "erie-small:not-for-you",
    ]);
  });

  it("checks fit over MCP without listing what a rule rules out", async () => {
    const server = new McpServer({ name: "fit-test", version: "0.0.0" });
    registerFundingMcpTools(server, {
      today: () => "2026-12-07",
      programs: [...PROGRAMS, local],
    });
    const [clientTransport, serverTransport] =
      InMemoryTransport.createLinkedPair();
    const client = new Client({ name: "fit-client", version: "1.0.0" });
    await Promise.all([
      server.connect(serverTransport),
      client.connect(clientTransport),
    ]);
    const result = await client.callTool({
      name: CHECK_FUNDING_FIT_TOOL,
      arguments: { place: "niagara" },
    });
    const output = checkFundingFitMcpOutputSchema.parse(
      result.structuredContent,
    );
    expect(output.counts).toEqual({
      open: 0,
      check: 4,
      unknown: 0,
      notForYou: 1,
    });
    expect(output.programs.map((program) => program.id)).not.toContain(
      "erie-small",
    );
    expect(output.guidance).toMatch(/never submit/u);
    await client.close();
  });
});

describe("funding calendar", () => {
  it("keeps the deadline all day with a reminder a week before", async () => {
    const { fundingCalendar } = await import("./calendar");
    const ics = fundingCalendar(PROGRAMS[2]!, new Date("2026-12-07T15:00:00Z"));
    // Before it opens, an announced program's date is the day it opens.
    expect(
      fundingCalendar({ ...PROGRAMS[4]!, deadline: "2027-02-10" }),
    ).toContain("DTSTART;VALUE=DATE:20270115");
    expect(ics).toContain("DTSTART;VALUE=DATE:20261215");
    expect(ics).toContain("DTEND;VALUE=DATE:20261216");
    expect(ics).toContain("TRIGGER:-P7D");
    expect(ics).toContain("SUMMARY:Apply by today: Winter Pitch Night");
    expect(ics?.split("\r\n").every((line) => line.length <= 75)).toBe(true);
    expect(fundingCalendar(PROGRAMS[0]!)).toBe(null);
  });

  it("hands the founder's own AI a prompt that stops before submitting", async () => {
    const { fundingAgentPrompt } = await import("./agentPrompt");
    const prompt = fundingAgentPrompt(PROGRAMS[1]!);
    expect(prompt).toContain('search_funding with programId "spring-grant"');
    expect(prompt).toContain("check_funding_fit");
    expect(prompt).toMatch(/I submit it myself/u);
  });
});
