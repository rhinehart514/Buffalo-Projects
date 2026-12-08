import { cappedLimit } from "@buffalo/schema";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import { FUNDING_PATH } from "../catalog";

import {
  awardSchema,
  buyerSchema,
  FUNDING_SOURCES,
  openCallSchema,
  sourceReadSchema,
  type FundingSnapshot,
} from "./contracts";
import { callTier, filterAwards, filterBuyers, filterCalls } from "./model";

const SITE_URL = "https://buffaloprojects.com";

export const FUNDING_CALLS_TOOL = "find_funding_calls";
export const FEDERAL_BUYERS_TOOL = "list_federal_buyers";

export interface FederalFundingMcpOptions {
  readonly read?: () => Promise<FundingSnapshot | null>;
  readonly today?: () => string;
}

const ANNOTATIONS = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: true,
} as const;

const coverageSchema = z.object({
  checkedAt: z.iso.datetime().nullable(),
  window: z.object({ from: z.iso.date(), to: z.iso.date() }).nullable(),
  sources: z.array(sourceReadSchema),
  page: z.url(),
  license: z.string(),
  note: z.string(),
});

function coverage(snapshot: FundingSnapshot | null) {
  return {
    checkedAt: snapshot?.checkedAt ?? null,
    window: snapshot?.window ?? null,
    sources: snapshot?.sources ?? [],
    page: `${SITE_URL}${FUNDING_PATH}#federal`,
    license: FUNDING_SOURCES.usaspending.license,
    note: snapshot
      ? "Figures are the federal sources' own. A WNY track record sums what USAspending shows each Assistance Listing paid recipients in the eight WNY counties in the window; it says nothing about any applicant's chances. Check the call on Grants.gov before acting."
      : "The federal sources did not answer on this read. Nothing here means there are no calls; try again later or open the sources directly.",
  };
}

const callsOutputSchema = z.object({
  coverage: coverageSchema,
  total: z.number().int(),
  calls: z.array(
    openCallSchema.extend({
      wnyRecord: z.enum(["small-business-wins", "wny-wins", "no-wny-record"]),
    }),
  ),
});

const buyersOutputSchema = z.object({
  coverage: coverageSchema,
  by: z.enum(["agency", "industry"]),
  total: z.number().int(),
  buyers: z.array(buyerSchema),
  largestAwards: z.array(awardSchema),
});

function result(
  structured:
    | z.infer<typeof callsOutputSchema>
    | z.infer<typeof buyersOutputSchema>,
) {
  return {
    content: [
      { type: "text" as const, text: JSON.stringify(structured, null, 2) },
    ],
    structuredContent: structured,
  };
}

async function defaultRead(): Promise<FundingSnapshot | null> {
  const { readFundingSnapshot } = await import("./cachedRead");
  return readFundingSnapshot();
}

/** Two public reads over federal money in Western New York. */
export function registerFederalFundingMcpTools(
  server: McpServer,
  options: FederalFundingMcpOptions = {},
): void {
  const read = options.read ?? defaultRead;
  const today = options.today ?? (() => new Date().toISOString().slice(0, 10));

  server.registerTool(
    FUNDING_CALLS_TOOL,
    {
      title: "Open federal funding calls, with WNY's track record",
      description:
        "Find federal grant and cooperative-agreement calls open now (or forecast) to small businesses, from Grants.gov, each joined to what the same Assistance Listings already paid recipients in Western New York (USAspending). Calls whose programs paid WNY small businesses come first, then those that paid anyone in WNY. Use when a builder, founder, researcher or small business asks what federal money they could go after. Never tells anyone they qualify: send them to the call's url.",
      inputSchema: z
        .object({
          query: z
            .string()
            .max(200)
            .optional()
            .describe("Words to match in the title, agency or program"),
          agency: z
            .string()
            .max(120)
            .optional()
            .describe("Agency name or words from it, such as NSF or Energy."),
          wnyRecord: z
            .enum(["small-business-wins", "wny-wins", "all"])
            .default("wny-wins")
            .describe(
              "small-business-wins: programs that paid WNY small businesses; wny-wins: programs that paid anyone in WNY; all: every open call",
            ),
          status: z
            .enum(["posted", "forecasted", "all"])
            .default("all")
            .describe(
              "posted: accepting applications now; forecasted: announced but not yet open.",
            ),
          closingBy: z.iso
            .date()
            .optional()
            .describe(
              "Only calls with a stated deadline on or before this day",
            ),
          limit: cappedLimit(25, 10),
        })
        .strict(),
      outputSchema: callsOutputSchema,
      annotations: ANNOTATIONS,
    },
    async ({ query, agency, wnyRecord, status, closingBy, limit }) => {
      const snapshot = await read();
      const calls = snapshot
        ? filterCalls(
            snapshot.calls,
            { query, agency, tier: wnyRecord, status, closingBy },
            today(),
          )
        : [];
      return result({
        coverage: coverage(snapshot),
        total: calls.length,
        calls: calls
          .slice(0, limit)
          .map((call) => ({ ...call, wnyRecord: callTier(call) })),
      });
    },
  );

  server.registerTool(
    FEDERAL_BUYERS_TOOL,
    {
      title:
        "Who in the federal government already buys from WNY small businesses",
      description:
        "List the federal agencies or industries (NAICS) that paid small businesses in Western New York through contracts in the window, from USAspending, with the largest matching awards. Each industry links to SAM.gov's open solicitations for that NAICS code. Use when someone asks about selling to the federal government from Buffalo or WNY.",
      inputSchema: z
        .object({
          by: z
            .enum(["agency", "industry"])
            .default("industry")
            .describe("Group awards by federal agency or by industry (NAICS)."),
          query: z
            .string()
            .max(200)
            .optional()
            .describe("Words or a NAICS code to match"),
          limit: cappedLimit(25, 10),
        })
        .strict(),
      outputSchema: buyersOutputSchema,
      annotations: ANNOTATIONS,
    },
    async ({ by, query, limit }) => {
      const snapshot = await read();
      const buyers = snapshot
        ? filterBuyers(
            by === "agency" ? snapshot.buyers : snapshot.industries,
            query,
          )
        : [];
      const awards = snapshot
        ? filterAwards(snapshot.awards, { query, kind: "contract" }).slice(0, 5)
        : [];
      return result({
        coverage: coverage(snapshot),
        by,
        total: buyers.length,
        buyers: buyers.slice(0, limit),
        largestAwards: awards,
      });
    },
  );
}
