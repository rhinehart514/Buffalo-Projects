import { cappedLimit } from "@buffalo/schema";
import { z } from "zod";

/** The versioned wire boundary for the public Organization MCP reads. */
export const NETWORK_MCP_CONTRACT_VERSION = "2.0.0" as const;

const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9:_./-]{0,199}$/u;
const SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,118}[a-z0-9])?$/u;

/** IDs are opaque to the MCP. Their shape prevents path and URI injection. */
export const networkIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(200)
  .regex(ID_PATTERN, "Invalid network resource identifier")
  .describe("An opaque Organization, Job, Event, or source ID.");

export const networkSlugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1)
  .max(120)
  .regex(SLUG_PATTERN, "Invalid network slug");

const httpUrlSchema = z
  .string()
  .trim()
  .url()
  .refine((value) => /^https?:\/\//iu.test(value), {
    message: "URL must use http or https",
  });

const timestampSchema = z.string().datetime({ offset: true });

export const publicSourceSchema = z
  .object({
    id: networkIdSchema,
    name: z.string().trim().min(1).max(200),
    url: httpUrlSchema.nullable(),
    correctionUrl: httpUrlSchema.nullable(),
    observedAt: timestampSchema.nullable(),
    freshness: z.enum(["current", "stale", "failed", "unknown"]),
  })
  .strict();

const publicFreshnessSchema = z
  .object({
    status: z.enum(["current", "stale", "failed", "unknown"]),
    observedAt: timestampSchema.nullable(),
    explanation: z.string().trim().min(1).max(500),
  })
  .strict();

const publicPlacementSchema = z
  .object({
    id: networkIdSchema,
    label: z.string().trim().min(1).max(240),
    latitude: z.number().gte(-90).lte(90).nullable(),
    longitude: z.number().gte(-180).lte(180).nullable(),
    sourceId: networkIdSchema.nullable(),
  })
  .strict();

const publicJobSummarySchema = z
  .object({
    id: networkIdSchema,
    title: z.string().trim().min(1).max(240),
    location: z.string().trim().max(240),
    detailsUrl: httpUrlSchema,
    source: publicSourceSchema,
    updatedAt: timestampSchema.nullable(),
  })
  .strict();

const publicEventSummarySchema = z
  .object({
    id: networkIdSchema,
    title: z.string().trim().min(1).max(240),
    location: z.string().trim().max(240),
    startsAt: timestampSchema
      .nullable()
      .describe(
        "The next occurrence as an instant with Buffalo's offset; local midnight when the host stated no time. start says which.",
      ),
    start: z
      .string()
      .nullable()
      .optional()
      .describe(
        "Local start: ISO 8601 with offset when the host stated a time, else the date alone.",
      ),
    end: z
      .string()
      .nullable()
      .optional()
      .describe("Local end, only when the host stated one."),
    timeZone: z.literal("America/New_York").optional(),
    detailsUrl: httpUrlSchema,
    source: publicSourceSchema,
  })
  .strict();

/** Public Organization data. The shape intentionally excludes grants, users, and drafts. */
export const publicOrganizationSchema = z
  .object({
    contractVersion: z.literal(NETWORK_MCP_CONTRACT_VERSION),
    kind: z.literal("organization"),
    id: networkIdSchema,
    slug: networkSlugSchema,
    name: z.string().trim().min(1).max(240),
    summary: z.string().trim().max(2000).nullable(),
    canonicalUrl: httpUrlSchema.nullable(),
    participationUrl: httpUrlSchema.nullable(),
    detailsUrl: httpUrlSchema,
    correctionUrl: httpUrlSchema.nullable(),
    sources: z.array(publicSourceSchema).max(100),
    freshness: publicFreshnessSchema,
    placements: z.array(publicPlacementSchema).max(100),
    jobs: z.array(publicJobSummarySchema).max(500),
    events: z.array(publicEventSummarySchema).max(500),
  })
  .strict();
export type PublicOrganization = z.infer<typeof publicOrganizationSchema>;

export const findOrganizationInputSchema = z
  .object({
    query: z
      .string()
      .trim()
      .max(240)
      .optional()
      .describe(
        'An organization name or words from it, such as "43North" or "Kaleida". Omit to browse every published Organization.',
      ),
    limit: cappedLimit(50, 10),
    cursor: z
      .string()
      .regex(/^\d{1,5}$/u, "Pass pagination.nextCursor from the previous page.")
      .optional()
      .describe(
        "pagination.nextCursor from the previous page; omit for the first.",
      ),
  })
  .strict();
export type FindOrganizationInput = z.infer<typeof findOrganizationInputSchema>;

export const getOrganizationInputSchema = z
  .object({
    idOrSlug: z
      .string()
      .trim()
      .min(1)
      .max(200)
      .describe(
        "The id or slug find_organizations returned, or the last part of a buffaloprojects.com organization URL.",
      ),
  })
  .strict();
export type GetOrganizationInput = z.infer<typeof getOrganizationInputSchema>;

export const listOrganizationActivityInputSchema = z
  .object({
    organizationId: networkIdSchema,
    include: z
      .array(z.enum(["jobs", "events"]))
      .min(1)
      .max(2)
      .default(["jobs", "events"])
      .describe("Which activity to list: jobs, events, or both (default)."),
    limit: cappedLimit(100, 25),
  })
  .strict();
export type ListOrganizationActivityInput = z.infer<
  typeof listOrganizationActivityInputSchema
>;

export const publicOrganizationCardSchema = z
  .object({
    contractVersion: z.literal(NETWORK_MCP_CONTRACT_VERSION),
    kind: z.literal("organization"),
    id: networkIdSchema,
    slug: networkSlugSchema,
    name: z.string().trim().min(1).max(240),
    summary: z.string().trim().max(1000).nullable(),
    canonicalUrl: httpUrlSchema.nullable(),
    detailsUrl: httpUrlSchema,
    correctionUrl: httpUrlSchema.nullable(),
    sourceCount: z.number().int().nonnegative(),
    freshness: publicFreshnessSchema,
  })
  .strict();

export const findOrganizationOutputSchema = z
  .object({
    contractVersion: z.literal(NETWORK_MCP_CONTRACT_VERSION),
    query: z.string(),
    results: z.array(publicOrganizationCardSchema).max(50),
    pagination: z
      .object({
        limit: z.number().int().min(1),
        nextCursor: z
          .string()
          .nullable()
          .describe("Pass as cursor for the next page; null on the last."),
      })
      .strict()
      .optional(),
    boundaries: z
      .object({
        sourceOwnership: z.string().trim().min(1).max(500),
        privacy: z.string().trim().min(1).max(500),
      })
      .strict(),
  })
  .strict();
export type FindOrganizationOutput = z.infer<
  typeof findOrganizationOutputSchema
>;

export const getOrganizationOutputSchema = z
  .object({
    contractVersion: z.literal(NETWORK_MCP_CONTRACT_VERSION),
    organization: publicOrganizationSchema.nullable(),
  })
  .strict();
export type GetOrganizationOutput = z.infer<typeof getOrganizationOutputSchema>;

export const organizationActivityOutputSchema = z
  .object({
    contractVersion: z.literal(NETWORK_MCP_CONTRACT_VERSION),
    organizationId: networkIdSchema,
    jobs: z.array(publicJobSummarySchema).max(100),
    events: z.array(publicEventSummarySchema).max(100),
  })
  .strict();
export type OrganizationActivityOutput = z.infer<
  typeof organizationActivityOutputSchema
>;
