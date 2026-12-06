import { z } from "zod";

/**
 * Federal money in Western New York, read from two public-domain federal
 * sources: USAspending (what agencies already paid WNY recipients) and
 * Grants.gov (what is open now). Every figure is the source's own; nothing
 * here is estimated, scored or inferred about a recipient.
 */

/** The eight WNY counties as FIPS county codes within New York (36). */
export const WNY_COUNTIES = [
  { fips: "029", name: "Erie" },
  { fips: "063", name: "Niagara" },
  { fips: "013", name: "Chautauqua" },
  { fips: "009", name: "Cattaraugus" },
  { fips: "003", name: "Allegany" },
  { fips: "121", name: "Wyoming" },
  { fips: "037", name: "Genesee" },
  { fips: "073", name: "Orleans" },
] as const;

export const FUNDING_SOURCES = {
  usaspending: {
    name: "USAspending.gov",
    url: "https://www.usaspending.gov/search",
    license: "Public domain (U.S. federal government data)",
  },
  grantsGov: {
    name: "Grants.gov",
    url: "https://www.grants.gov/search-grants",
    license: "Public domain (U.S. federal government data)",
  },
} as const;

export type FundingSourceId = keyof typeof FUNDING_SOURCES;

/** One federal assistance program (an Assistance Listing, formerly CFDA). */
export const programSchema = z.object({
  code: z.string(),
  name: z.string(),
  /** Obligated to WNY recipients in the window, as USAspending sums it. */
  amountUsd: z.number(),
});
export type Program = z.infer<typeof programSchema>;

/** An agency or industry that paid WNY small businesses through contracts. */
export const buyerSchema = z.object({
  code: z.string(),
  name: z.string(),
  amountUsd: z.number(),
  /** Where the person goes to see the source rows. */
  sourceUrl: z.url(),
  /** Open federal solicitations for this industry, when it is an industry. */
  openSolicitationsUrl: z.url().nullable(),
});
export type Buyer = z.infer<typeof buyerSchema>;

export const awardSchema = z.object({
  id: z.string(),
  kind: z.enum(["grant", "contract"]),
  recipient: z.string(),
  city: z.string().nullable(),
  county: z.string().nullable(),
  agency: z.string(),
  subAgency: z.string().nullable(),
  description: z.string(),
  amountUsd: z.number(),
  startDate: z.iso.date().nullable(),
  /** Assistance listing for a grant, NAICS for a contract. */
  program: z.object({ code: z.string(), name: z.string() }).nullable(),
  url: z.url(),
});
export type Award = z.infer<typeof awardSchema>;

/** Where WNY already wins in the programs an open call names. */
export const trackRecordSchema = z.object({
  /** The (at most three) largest programs on the call that paid any WNY recipient in the window. */
  programs: z.array(programSchema),
  /** Of those, the amount paid to WNY small businesses. */
  smallBusinessUsd: z.number(),
  anyRecipientUsd: z.number(),
});
export type TrackRecord = z.infer<typeof trackRecordSchema>;

export const openCallSchema = z.object({
  id: z.string(),
  number: z.string(),
  title: z.string(),
  agency: z.string(),
  status: z.enum(["posted", "forecasted"]),
  openDate: z.iso.date().nullable(),
  closeDate: z.iso.date().nullable(),
  assistanceListings: z.array(z.string()),
  url: z.url(),
  wny: trackRecordSchema,
});
export type OpenCall = z.infer<typeof openCallSchema>;

export const sourceReadSchema = z.object({
  id: z.enum(["usaspending", "grantsGov"]),
  name: z.string(),
  url: z.url(),
  ok: z.boolean(),
  /** What failed, in a sentence, when it did. */
  problem: z.string().nullable(),
});
export type SourceRead = z.infer<typeof sourceReadSchema>;

export const fundingSnapshotSchema = z.object({
  checkedAt: z.iso.datetime(),
  /** The span of award actions USAspending was asked about. */
  window: z.object({ from: z.iso.date(), to: z.iso.date() }),
  sources: z.array(sourceReadSchema),
  calls: z.array(openCallSchema),
  grantPrograms: z.array(programSchema),
  smallBusinessGrantPrograms: z.array(programSchema),
  buyers: z.array(buyerSchema),
  industries: z.array(buyerSchema),
  awards: z.array(awardSchema),
});
export type FundingSnapshot = z.infer<typeof fundingSnapshotSchema>;
