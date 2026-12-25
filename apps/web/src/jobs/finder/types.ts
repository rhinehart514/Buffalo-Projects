import { z } from "zod";

import { SectorSchema, SourceTierSchema } from "../schema";

/** What the finder is given about one employer, and what it hands back. */

export const EmployerTargetSchema = z.object({
  /** The name as filed with the Department of Labor. */
  name: z.string().min(1),
  city: z.string().min(1),
  businessCode: z.string().nullable(),
  activeParticipants: z.number().int().optional(),
  /** A website someone proposed. It counts only once the site proves it. */
  website: z.string().url().optional(),
  careersUrl: z.string().url().optional(),
});
export type EmployerTarget = z.infer<typeof EmployerTargetSchema>;

/** A proposal from `--hints`: joined to a filing by its filed name. */
export const HintsSchema = z.array(
  z.object({
    name: z.string().min(1),
    website: z.string().url().nullish(),
    careersUrl: z.string().url().nullish(),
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
  website: z.object({ url: z.string(), how: z.string() }).nullable(),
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
