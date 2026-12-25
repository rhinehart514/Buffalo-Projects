import { cappedLimit } from "@buffalo/schema";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import {
  artsAwardsSchema,
  type ArtsAwards,
  type ArtsAwardsQuery,
} from "./arts";
import { cityRecordsSchema, type CityRecords } from "./city/contracts";
import type { CityRecordsQuery } from "./city/read";
import {
  FILING_KINDS,
  FILINGS_TOOL,
  filingsSchema,
  namedPublicRecordsOpen,
  type Filings,
  type FilingsQuery,
} from "./filings";
import { WNY_COUNTIES } from "./sources";

export const CITY_RECORDS_TOOL = "look_up_city_records";
export const ARTS_AWARDS_TOOL = "search_arts_awards";

export interface PublicRecordsMcpOptions {
  /** Businesses that asked to stay out, everywhere; the server passes the list. */
  readonly optedOut: (name: string) => boolean;
  readonly lookUp?: (query: CityRecordsQuery) => Promise<CityRecords>;
  readonly findAwards?: (query: ArtsAwardsQuery) => Promise<ArtsAwards>;
  readonly findFilings?: (query: FilingsQuery) => Promise<Filings | null>;
}

const ANNOTATIONS = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: true,
} as const;

/** The same input for the tool and /api/records/address. */
export const cityRecordsInputSchema = z
  .object({
    address: z
      .string()
      .trim()
      .min(1)
      .max(200)
      .optional()
      .describe("As a person writes it: 341 Delaware Ave"),
    trade: z
      .string()
      .trim()
      .min(1)
      .max(80)
      .optional()
      .describe("A kind of business, such as restaurant or tattoo"),
    limit: cappedLimit(50, 10),
  })
  .strict()
  .refine(
    ({ address, trade }) => address !== undefined || trade !== undefined,
    {
      message: "Pass an address, a trade, or both",
      path: ["address"],
    },
  );

/** The same input for the tool and /api/records/arts. */
export const artsAwardsInputSchema = z
  .object({
    query: z
      .string()
      .trim()
      .max(200)
      .optional()
      .describe(
        "Organization, town, program or project words, such as dance; never an artist's name",
      ),
    county: z.enum(WNY_COUNTIES).optional(),
    sinceYear: z.number().int().min(2000).max(2100).optional(),
    forArtists: z
      .boolean()
      .optional()
      .describe("true: only grants that backed one artist's project"),
    limit: cappedLimit(50, 10),
  })
  .strict();

/** The same input for the tool and /api/records/filings. */
export const filingsInputSchema = z
  .object({
    near: z
      .string()
      .trim()
      .max(80)
      .optional()
      .describe("A town, ZIP code, county or street in Western New York."),
    query: z
      .string()
      .trim()
      .max(120)
      .optional()
      .describe("Words in the business's name or its type, such as brewery."),
    kind: z.enum(FILING_KINDS).optional(),
    since: z.iso
      .date()
      .optional()
      .describe("Only records dated on or after this day"),
    limit: cappedLimit(50, 10),
  })
  .strict();

function result(structured: CityRecords | ArtsAwards | Filings) {
  return {
    content: [{ type: "text" as const, text: JSON.stringify(structured) }],
    structuredContent: structured,
  };
}

/** Public reads over the city's and the state's own records. */
export function registerPublicRecordsMcpTools(
  server: McpServer,
  options: PublicRecordsMcpOptions,
): void {
  const { optedOut } = options;
  const lookUp =
    options.lookUp ??
    (async (query) =>
      (await import("./cachedRead")).lookUpCityRecords(query, optedOut));
  const findAwards =
    options.findAwards ??
    (async (query) =>
      (await import("./cachedRead")).findArtsAwards(query, optedOut));

  server.registerTool(
    CITY_RECORDS_TOOL,
    {
      title: "City of Buffalo records for an address or trade",
      description:
        "The city's own records for an address or a trade: zone, permits, business licenses with expiry dates, and planning, zoning and preservation approvals, each dated and linked. Use when someone is considering a building or asks who holds a kind of license. City of Buffalo only. Records, never whether something is allowed, licensed or needed today: for that, coverage.cityOffice. When status is several, ask which candidate they mean. ok false means that source did not answer; say so. No people, owners or complaints.",
      inputSchema: cityRecordsInputSchema,
      outputSchema: cityRecordsSchema,
      annotations: ANNOTATIONS,
    },
    async (query) => result(await lookUp(query)),
  );

  server.registerTool(
    ARTS_AWARDS_TOOL,
    {
      title: "State arts awards in Western New York",
      description:
        "New York State Council on the Arts grants since 2003, newest first: who was paid, for what, how much. Use when an artist or arts organization asks who won state arts money, or who sponsors artists' projects (forArtists: true). Past awards, not open calls (search_funding).",
      inputSchema: artsAwardsInputSchema,
      outputSchema: artsAwardsSchema,
      annotations: ANNOTATIONS,
    },
    async (query) => result(await findAwards(query)),
  );

  if (!namedPublicRecordsOpen()) {
    return;
  }
  const findFilings =
    options.findFilings ??
    (async (query) =>
      (await import("./read")).publishedFilings(query, optedOut));
  server.registerTool(
    FILINGS_TOOL,
    {
      title: "Who applied for a liquor license or won agency approval in WNY",
      description:
        "Businesses in Western New York with a pending liquor license application, and projects development agencies approved, by town, ZIP code, county or type. Use when someone who sells to new businesses asks what may be opening near them. Say what the record says (applied for a liquor license), never that a place is opening, with the date in coverage.sources: this copy can be weeks old. No people's names.",
      inputSchema: filingsInputSchema,
      outputSchema: filingsSchema,
      annotations: ANNOTATIONS,
    },
    async (query) => {
      const filings = await findFilings(query);
      return filings
        ? result(filings)
        : {
            content: [
              {
                type: "text" as const,
                text: "These records are not available right now.",
              },
            ],
            isError: true,
          };
    },
  );
}
