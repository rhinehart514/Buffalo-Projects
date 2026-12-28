import { cappedLimit } from "@buffalo/schema";
import { z } from "zod";

import {
  ARTS_AWARDS_PATH,
  ARTS_AWARDS_TOOL,
  artsAwardsSchema,
  type ArtsAwards,
  type ArtsAwardsQuery,
} from "./arts";
import { cityRecordsSchema, type CityRecords } from "./city/contracts";
import {
  CITY_RECORDS_PATH,
  CITY_RECORDS_TOOL,
  type CityRecordsQuery,
} from "./city/read";
import {
  FILING_KINDS,
  FILINGS_PATH,
  FILINGS_TOOL,
  filingsSchema,
  namedPublicRecordsOpen,
  type Filings,
  type FilingsQuery,
} from "./filings";
import { WNY_COUNTIES } from "./sources";

import { CannotCall, defineCapability } from "@/kernel/contract";

/** Where the records come from, when it isn't the live sources. */
export interface PublicRecordsReads {
  readonly lookUp?: (query: CityRecordsQuery) => Promise<CityRecords>;
  readonly findAwards?: (query: ArtsAwardsQuery) => Promise<ArtsAwards>;
  readonly findFilings?: (query: FilingsQuery) => Promise<Filings | null>;
}

const cityRecordsInputSchema = z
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

const artsAwardsInputSchema = z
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

const filingsInputSchema = z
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

/**
 * The city's and the state's own records. `optedOut` is who asked to stay out
 * everywhere: the caller owns that list, and nothing is made without it
 * (capabilities/publicRecords.ts hands it over).
 */
export function publicRecordsCapabilities({
  optedOut,
  lookUp = async (query) =>
    (await import("./cachedRead")).lookUpCityRecords(query, optedOut),
  findAwards = async (query) =>
    (await import("./cachedRead")).findArtsAwards(query, optedOut),
  findFilings = async (query) =>
    (await import("./read")).publishedFilings(query, optedOut),
}: PublicRecordsReads & { readonly optedOut: (name: string) => boolean }) {
  const city = defineCapability({
    name: CITY_RECORDS_TOOL,
    title: "City of Buffalo records for an address or trade",
    about:
      "The city's own records for an address or a trade: zone, permits, business licenses with expiry dates, and planning, zoning and preservation approvals, each dated and linked. Use when someone is considering a building or asks who holds a kind of license. City of Buffalo only. Records, never whether something is allowed, licensed or needed today: for that, coverage.cityOffice. When status is several, ask which candidate they mean. ok false means that source did not answer; say so. No people, owners or complaints.",
    by: "Buffalo Projects",
    effect: "reads",
    outside: true,
    path: CITY_RECORDS_PATH,
    input: cityRecordsInputSchema,
    output: cityRecordsSchema,
    run: (query) => lookUp(query),
  });
  const arts = defineCapability({
    name: ARTS_AWARDS_TOOL,
    title: "State arts awards in Western New York",
    about:
      "New York State Council on the Arts grants since 2003, newest first: who was paid, for what, how much. Use when an artist or arts organization asks who won state arts money, or who sponsors artists' projects (forArtists: true). Past awards, not open calls (search_funding).",
    by: "Buffalo Projects",
    effect: "reads",
    outside: true,
    path: ARTS_AWARDS_PATH,
    input: artsAwardsInputSchema,
    output: artsAwardsSchema,
    run: (query) => findAwards(query),
  });
  const filings = defineCapability({
    name: FILINGS_TOOL,
    title: "Who applied for a liquor license or won agency approval in WNY",
    about:
      "Businesses in Western New York with a pending liquor license application, and projects development agencies approved, by town, ZIP code, county or type. Use when someone who sells to new businesses asks what may be opening near them. Say what the record says (applied for a liquor license), never that a place is opening, with the date in coverage.sources: this copy can be weeks old. No people's names.",
    by: "Buffalo Projects",
    effect: "reads",
    open: namedPublicRecordsOpen,
    path: FILINGS_PATH,
    input: filingsInputSchema,
    output: filingsSchema,
    async run(query) {
      const found = await findFilings(query);
      if (!found) {
        throw new CannotCall(
          "unavailable",
          "These records are not available right now.",
        );
      }
      return found;
    },
  });
  return { city, arts, filings };
}
