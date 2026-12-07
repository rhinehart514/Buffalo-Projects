import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import {
  fundingCheckedAt,
  fundingProgramPath,
  FUNDING_PATH,
  getOpenFunding,
  listOpenFunding,
  searchFunding,
  takesNoEquity,
} from "./catalog";
import {
  FUNDING_FACT_FIELDS,
  FUNDING_KINDS,
  type FundingProgram,
} from "./contracts";

import { todayIso } from "@/time/buffaloDate";

const SITE_URL = "https://buffaloprojects.com";

export const SEARCH_FUNDING_TOOL = "search_funding";
export const GET_FUNDING_TOOL = "get_funding_program";

const READ_ONLY = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
} as const;

const agentProgramSchema = z.object({
  id: z.string(),
  name: z.string(),
  organizer: z.object({ name: z.string(), url: z.url() }),
  kind: z.enum(FUNDING_KINDS),
  summary: z.string(),
  status: z.enum(["deadline", "rolling", "upcoming"]),
  deadline: z.iso.date().nullable(),
  opensAt: z.iso.date().nullable(),
  noEquityStated: z.boolean(),
  facts: z.array(
    z.object({
      field: z.enum(FUNDING_FACT_FIELDS),
      text: z.string(),
      quote: z.string(),
    }),
  ),
  sourceUrl: z.url(),
  applyUrl: z.url().nullable(),
  url: z.url(),
  checkedAt: z.iso.date(),
});

const GUIDANCE =
  "Every fact is a quote from the organizer's own page, checked on checkedAt. Repeat only what the facts say, and send the person to applyUrl or sourceUrl to apply. The organizer decides who gets in; Buffalo Projects applies for no one, ranks no one and takes no stake.";

export const searchFundingMcpInputSchema = z
  .object({
    query: z
      .string()
      .trim()
      .max(200)
      .optional()
      .describe("Words to match, e.g. 'food', 'clean energy', 'pre-seed'."),
    kind: z.enum(FUNDING_KINDS).optional(),
    deadlineBefore: z.iso
      .date()
      .optional()
      .describe("Only programs whose deadline falls on or before this day."),
    noEquity: z
      .boolean()
      .optional()
      .describe("Only programs whose own page says they take no equity."),
    limit: z.number().int().min(1).max(50).default(20),
  })
  .strict();

export const searchFundingMcpOutputSchema = z.object({
  programs: z.array(agentProgramSchema),
  total: z.number().int().min(0),
  checkedAt: z.iso.date().nullable(),
  url: z.url(),
  guidance: z.string(),
});

export const getFundingMcpInputSchema = z
  .object({ id: z.string().trim().min(1).max(200) })
  .strict();

export const getFundingMcpOutputSchema = z.object({
  program: agentProgramSchema.nullable(),
  guidance: z.string(),
});

function toAgentProgram(program: FundingProgram) {
  return {
    id: program.id,
    name: program.name,
    organizer: program.organizer,
    kind: program.kind,
    summary: program.summary,
    status: program.status,
    deadline: program.deadline,
    opensAt: program.opensAt,
    noEquityStated: takesNoEquity(program),
    facts: program.facts,
    sourceUrl: program.sourceUrl,
    applyUrl: program.applyUrl,
    url: `${SITE_URL}${fundingProgramPath(program.id)}`,
    checkedAt: program.checkedAt,
  };
}

function jsonResult(
  result:
    | z.infer<typeof searchFundingMcpOutputSchema>
    | z.infer<typeof getFundingMcpOutputSchema>,
) {
  return {
    content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }],
    structuredContent: result,
  };
}

/** Register the read-only funding tools on any Buffalo Projects MCP server. */
export function registerFundingMcpTools(
  server: McpServer,
  options: { today?: () => string; programs?: readonly FundingProgram[] } = {},
): void {
  const today = () => options.today?.() ?? todayIso();
  server.registerTool(
    SEARCH_FUNDING_TOOL,
    {
      title: "Find money and programs for Buffalo founders",
      description:
        "Search grants, loans, investment, pitch competitions, accelerators and incubators open to people starting companies in Buffalo and Western New York. Each result quotes the organizer's own page and links to where to apply. Soonest deadline first.",
      inputSchema: searchFundingMcpInputSchema,
      outputSchema: searchFundingMcpOutputSchema,
      annotations: READ_ONLY,
    },
    ({ limit, ...search }) => {
      const matches = searchFunding(search, today(), options.programs);
      return jsonResult(
        searchFundingMcpOutputSchema.parse({
          programs: matches.slice(0, limit).map(toAgentProgram),
          total: matches.length,
          checkedAt: fundingCheckedAt(
            listOpenFunding(today(), options.programs),
          ),
          url: `${SITE_URL}${FUNDING_PATH}`,
          guidance: GUIDANCE,
        }),
      );
    },
  );
  server.registerTool(
    GET_FUNDING_TOOL,
    {
      title: "Get one funding program or founder program",
      description:
        "Load one open program by an id from search_funding or a buffaloprojects.com/funding/{id} URL, with every fact quoted from its source. Null once its deadline has passed.",
      inputSchema: getFundingMcpInputSchema,
      outputSchema: getFundingMcpOutputSchema,
      annotations: READ_ONLY,
    },
    ({ id }) => {
      const program = getOpenFunding(
        id.replace(/^.*\/funding\//u, ""),
        today(),
        options.programs,
      );
      return jsonResult(
        getFundingMcpOutputSchema.parse({
          program: program ? toAgentProgram(program) : null,
          guidance: GUIDANCE,
        }),
      );
    },
  );
}
