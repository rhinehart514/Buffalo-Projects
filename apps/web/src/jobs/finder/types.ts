import { z } from "zod";

import { SectorSchema, SourceTierSchema } from "../schema";

/** What the finder is given about one employer, and what it hands back. */

/** Where a source ties the filed company to the name or address proposed. */
const EvidenceSchema = z.object({ url: z.string().url(), quote: z.string() });

export const EmployerTargetSchema = z.object({
  /** The name as filed with the Department of Labor. */
  name: z.string().min(1),
  city: z.string().min(1),
  businessCode: z.string().nullable(),
  activeParticipants: z.number().int().optional(),
  /** The ZIP the filing was made from. */
  zip: z.string().optional(),
  /** The name the public knows it by, when that is not the filed one. */
  tradeName: z.string().optional(),
  evidence: EvidenceSchema.optional(),
  /** A website someone proposed. It counts only once the site proves it. */
  website: z.string().url().optional(),
  careersUrl: z.string().url().optional(),
  /**
   * Set for an employer from the frame (`../frame`): another list already puts
   * it in Western New York and gives its website, so the site has to name it
   * but not repeat the place. `names` are the other names it goes by.
   */
  placed: z
    .object({
      names: z.array(z.string()),
      sector: SectorSchema,
      /** Small and unknown: a home page with no jobs link gets few guesses. */
      brief: z.boolean(),
    })
    .optional(),
});
export type EmployerTarget = z.infer<typeof EmployerTargetSchema>;

/** A proposal from `--hints`: joined to a filing by its filed name. */
export const HintsSchema = z.array(
  z.object({
    name: z.string().min(1),
    website: z.string().url().nullish(),
    careersUrl: z.string().url().nullish(),
    tradeName: z.string().nullish(),
    evidence: EvidenceSchema.nullish().catch(null),
  }),
);

export const EMPLOYER_STATUSES = [
  "candidate",
  "already-registered",
  "no-adapter",
  "robots-blocked",
  "blocked",
  "no-openings-listed",
  "no-careers-page",
  "no-website-found",
  /** The website a list gave did not answer, or is somebody else's. */
  "site-unreachable",
  "site-not-theirs",
  "plan-vehicle",
] as const;

/** A source definition in the shape of `sourceDefinitions.json`. */
const SourceDefinitionSchema = z.object({
  source: z.object({
    sourceId: z.string(),
    organization: z.string(),
    sourceUrl: z.string().url(),
    sourceTier: SourceTierSchema,
    sector: SectorSchema,
    geography: z.string(),
    platform: z.string(),
    verifiedAt: z.string(),
  }),
  collector: z.looseObject({ adapter: z.string() }),
  policy: z.object({
    automatic: z.boolean(),
    authoritative: z.boolean(),
    localInventory: z.boolean(),
    wnyCompany: z.boolean(),
  }),
});
export type SourceDefinition = z.infer<typeof SourceDefinitionSchema>;

export const EmployerCheckSchema = z.object({
  name: z.string(),
  city: z.string(),
  businessCode: z.string().nullable(),
  activeParticipants: z.number().int().optional(),
  checkedAt: z.string(),
  website: z
    .object({
      url: z.string(),
      how: z.string(),
      /**
       * What shows the site is the filed company's: it names it, prints its
       * filing ZIP, or an evidence quote was found where the hint said.
       * `unverified` is a trade name only the hint ties to the filing.
       */
      tie: z.enum(["filed-name", "zip", "quote", "unverified"]).optional(),
    })
    .nullable(),
  careersUrl: z.string().nullable(),
  /** The hiring system the status stands on. */
  system: z.string().nullable(),
  boards: z.array(z.object({ system: z.string(), url: z.string() })),
  status: z.enum(EMPLOYER_STATUSES),
  registeredAs: z.string().nullable(),
  candidate: SourceDefinitionSchema.nullable(),
  /** Job titles read on an own-site list, for whoever reviews it. */
  openings: z.array(z.string()),
  notes: z.array(z.string()),
});
export type EmployerCheck = z.infer<typeof EmployerCheckSchema>;
export type EmployerStatus = EmployerCheck["status"];

export const FinderResultsSchema = z.object({
  generatedAt: z.string(),
  employers: z.array(EmployerCheckSchema),
});
export type FinderResults = z.infer<typeof FinderResultsSchema>;
