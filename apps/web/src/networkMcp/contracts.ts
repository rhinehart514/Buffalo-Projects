import { z } from "zod";

/** The versioned wire boundary for the Organization, Space, and Cohort MCP. */
export const NETWORK_MCP_CONTRACT_VERSION = "1.0.0" as const;
export const NETWORK_EXPORT_CONTRACT_VERSION = "1.0.0" as const;
export const NETWORK_FEED_CONTRACT_VERSION = "1.0.0" as const;

const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9:_./-]{0,199}$/u;
const SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,118}[a-z0-9])?$/u;
const KEY_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/u;
const HEX_64_PATTERN = /^[a-f0-9]{64}$/u;

/** IDs are opaque to the MCP. Their shape prevents path and URI injection. */
export const networkIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(200)
  .regex(ID_PATTERN, "Invalid network resource identifier")
  .describe("An opaque canonical Organization, Space, or Cohort ID.");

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

export const networkResourceKindSchema = z.enum([
  "organization",
  "space",
  "cohort",
]);
export type NetworkResourceKind = z.infer<typeof networkResourceKindSchema>;

export const networkResourceRefSchema = z
  .object({
    kind: networkResourceKindSchema,
    id: networkIdSchema,
  })
  .strict();
export type NetworkResourceRef = z.infer<typeof networkResourceRefSchema>;

export const organizationResourceRefSchema = z
  .object({ kind: z.literal("organization"), id: networkIdSchema })
  .strict();
export const spaceResourceRefSchema = z
  .object({ kind: z.literal("space"), id: networkIdSchema })
  .strict();
export const cohortResourceRefSchema = z
  .object({ kind: z.literal("cohort"), id: networkIdSchema })
  .strict();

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
export type PublicSource = z.infer<typeof publicSourceSchema>;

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
    startsAt: timestampSchema.nullable(),
    detailsUrl: httpUrlSchema,
    source: publicSourceSchema,
  })
  .strict();

export const publicSpaceSummarySchema = z
  .object({
    id: networkIdSchema,
    slug: networkSlugSchema,
    name: z.string().trim().min(1).max(240),
    status: z.enum(["planned", "active", "paused", "closed"]),
    detailsUrl: httpUrlSchema,
  })
  .strict();
export type PublicSpaceSummary = z.infer<typeof publicSpaceSummarySchema>;

export const publicCohortSummarySchema = z
  .object({
    id: networkIdSchema,
    slug: networkSlugSchema,
    name: z.string().trim().min(1).max(240),
    summary: z.string().trim().max(1000).nullable(),
    status: z.enum(["forming", "active", "closed"]),
    visibility: z.literal("public_summary"),
    participantCount: z.number().int().nonnegative().nullable(),
    detailsUrl: httpUrlSchema,
    correctionUrl: httpUrlSchema.nullable(),
  })
  .strict();
export type PublicCohortSummary = z.infer<typeof publicCohortSummarySchema>;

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
    spaces: z.array(publicSpaceSummarySchema).max(100),
    cohorts: z.array(publicCohortSummarySchema).max(100),
  })
  .strict();
export type PublicOrganization = z.infer<typeof publicOrganizationSchema>;

/** Public Space data. Access and capability fields are operator-approved facts. */
export const publicSpaceSchema = z
  .object({
    contractVersion: z.literal(NETWORK_MCP_CONTRACT_VERSION),
    kind: z.literal("space"),
    id: networkIdSchema,
    slug: networkSlugSchema,
    name: z.string().trim().min(1).max(240),
    status: z.enum(["planned", "active", "paused", "closed"]),
    operator: z
      .object({ id: networkIdSchema, name: z.string().trim().min(1).max(240) })
      .strict()
      .nullable(),
    place: z
      .object({
        id: networkIdSchema,
        label: z.string().trim().min(1).max(240),
        address: z.string().trim().max(500).nullable(),
      })
      .strict()
      .nullable(),
    summary: z.string().trim().max(2000).nullable(),
    accessSummary: z.string().trim().max(1000).nullable(),
    capabilities: z.array(z.string().trim().min(1).max(240)).max(100),
    availability: z.array(z.string().trim().min(1).max(500)).max(100),
    policies: z.array(z.string().trim().min(1).max(500)).max(100),
    detailsUrl: httpUrlSchema,
    requestUrl: httpUrlSchema.nullable(),
    correctionUrl: httpUrlSchema.nullable(),
    sources: z.array(publicSourceSchema).max(100),
    freshness: publicFreshnessSchema,
  })
  .strict();
export type PublicSpace = z.infer<typeof publicSpaceSchema>;

/** Only an intentionally public Cohort summary crosses the public MCP boundary. */
export const publicCohortSchema = z
  .object({
    contractVersion: z.literal(NETWORK_MCP_CONTRACT_VERSION),
    kind: z.literal("cohort"),
    id: networkIdSchema,
    slug: networkSlugSchema,
    name: z.string().trim().min(1).max(240),
    summary: z.string().trim().max(1000).nullable(),
    status: z.enum(["forming", "active", "closed"]),
    visibility: z.literal("public_summary"),
    participantCount: z.number().int().nonnegative().nullable(),
    detailsUrl: httpUrlSchema,
    correctionUrl: httpUrlSchema.nullable(),
    freshness: publicFreshnessSchema,
  })
  .strict();
export type PublicCohort = z.infer<typeof publicCohortSchema>;

export const publicNetworkResourceSchema = z.discriminatedUnion("kind", [
  publicOrganizationSchema,
  publicSpaceSchema,
  publicCohortSchema,
]);
export type PublicNetworkResource = z.infer<typeof publicNetworkResourceSchema>;

export const findOrganizationInputSchema = z
  .object({
    query: z.string().trim().min(1).max(240),
    limit: z.number().int().min(1).max(50).default(10),
  })
  .strict();
export type FindOrganizationInput = z.infer<typeof findOrganizationInputSchema>;

export const getOrganizationInputSchema = z
  .object({ idOrSlug: z.string().trim().min(1).max(200) })
  .strict();
export type GetOrganizationInput = z.infer<typeof getOrganizationInputSchema>;

export const listOrganizationActivityInputSchema = z
  .object({
    organizationId: networkIdSchema,
    include: z
      .array(z.enum(["jobs", "events", "spaces", "cohorts"]))
      .min(1)
      .max(4)
      .default(["jobs", "events", "spaces", "cohorts"]),
    limit: z.number().int().min(1).max(100).default(25),
  })
  .strict();
export type ListOrganizationActivityInput = z.infer<
  typeof listOrganizationActivityInputSchema
>;

export const getSpaceInputSchema = z
  .object({ idOrSlug: z.string().trim().min(1).max(200) })
  .strict();
export type GetSpaceInput = z.infer<typeof getSpaceInputSchema>;

export const listPublicCohortsInputSchema = z
  .object({
    query: z.string().trim().min(1).max(240).optional(),
    limit: z.number().int().min(1).max(50).default(20),
  })
  .strict();
export type ListPublicCohortsInput = z.infer<
  typeof listPublicCohortsInputSchema
>;

export const getPublicCohortInputSchema = z
  .object({ idOrSlug: z.string().trim().min(1).max(200) })
  .strict();
export type GetPublicCohortInput = z.infer<typeof getPublicCohortInputSchema>;

export const resolveCanonicalIdentityInputSchema = z
  .object({
    kind: networkResourceKindSchema,
    idOrSlug: z.string().trim().min(1).max(200),
  })
  .strict();
export type ResolveCanonicalIdentityInput = z.infer<
  typeof resolveCanonicalIdentityInputSchema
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
export type PublicOrganizationCard = z.infer<
  typeof publicOrganizationCardSchema
>;

export const findOrganizationOutputSchema = z
  .object({
    contractVersion: z.literal(NETWORK_MCP_CONTRACT_VERSION),
    query: z.string(),
    results: z.array(publicOrganizationCardSchema).max(50),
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
    spaces: z.array(publicSpaceSummarySchema).max(100),
    cohorts: z.array(publicCohortSummarySchema).max(100),
  })
  .strict();
export type OrganizationActivityOutput = z.infer<
  typeof organizationActivityOutputSchema
>;

export const getSpaceOutputSchema = z
  .object({
    contractVersion: z.literal(NETWORK_MCP_CONTRACT_VERSION),
    space: publicSpaceSchema.nullable(),
  })
  .strict();
export type GetSpaceOutput = z.infer<typeof getSpaceOutputSchema>;

export const listPublicCohortsOutputSchema = z
  .object({
    contractVersion: z.literal(NETWORK_MCP_CONTRACT_VERSION),
    results: z.array(publicCohortSummarySchema).max(50),
  })
  .strict();
export type ListPublicCohortsOutput = z.infer<
  typeof listPublicCohortsOutputSchema
>;

export const getPublicCohortOutputSchema = z
  .object({
    contractVersion: z.literal(NETWORK_MCP_CONTRACT_VERSION),
    cohort: publicCohortSchema.nullable(),
  })
  .strict();
export type GetPublicCohortOutput = z.infer<typeof getPublicCohortOutputSchema>;

export const resolveCanonicalIdentityOutputSchema = z
  .object({
    contractVersion: z.literal(NETWORK_MCP_CONTRACT_VERSION),
    requested: z
      .object({ kind: networkResourceKindSchema, idOrSlug: z.string() })
      .strict(),
    canonical: networkResourceRefSchema.nullable(),
    detailsUrl: httpUrlSchema.nullable(),
    correctionUrl: httpUrlSchema.nullable(),
  })
  .strict();
export type ResolveCanonicalIdentityOutput = z.infer<
  typeof resolveCanonicalIdentityOutputSchema
>;

/** OAuth scopes are intentionally short and resource-class specific. */
export const networkMcpScopeSchema = z.enum([
  "organizations:read",
  "organizations:write",
  "spaces:read",
  "spaces:write",
  "cohorts:read",
  "cohorts:write",
]);
export type NetworkMcpScope = z.infer<typeof networkMcpScopeSchema>;
export const NETWORK_MCP_SCOPES = networkMcpScopeSchema.options;

export const revisionNumberSchema = z
  .number()
  .int()
  .nonnegative()
  .max(9_007_199_254_740_991);
export const revisionIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(200)
  .regex(ID_PATTERN, "Invalid revision identifier");
export const idempotencyKeySchema = z
  .string()
  .trim()
  .min(8)
  .max(128)
  .regex(KEY_PATTERN, "Invalid idempotency key");

const nonEmptyPatchString = (max: number) => z.string().trim().min(1).max(max);

export const organizationAuthoredPatchSchema = z
  .object({
    name: nonEmptyPatchString(240).optional(),
    summary: z.string().trim().max(2000).nullable().optional(),
    canonicalUrl: httpUrlSchema.nullable().optional(),
    participationUrl: httpUrlSchema.nullable().optional(),
    correctionUrl: httpUrlSchema.nullable().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "Organization patch must change at least one authored field",
  });

export const spaceAuthoredPatchSchema = z
  .object({
    name: nonEmptyPatchString(240).optional(),
    summary: z.string().trim().max(2000).nullable().optional(),
    accessSummary: z.string().trim().max(1000).nullable().optional(),
    capabilities: z.array(nonEmptyPatchString(240)).max(100).optional(),
    availability: z.array(nonEmptyPatchString(500)).max(100).optional(),
    policies: z.array(nonEmptyPatchString(500)).max(100).optional(),
    requestUrl: httpUrlSchema.nullable().optional(),
    correctionUrl: httpUrlSchema.nullable().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "Space patch must change at least one authored field",
  });

export const cohortAuthoredPatchSchema = z
  .object({
    name: nonEmptyPatchString(240).optional(),
    summary: z.string().trim().max(1000).nullable().optional(),
    visibility: z.literal("private").or(z.literal("public_summary")).optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "Cohort patch must change at least one authored field",
  });

const grantRoleSchema = z.enum([
  "owner",
  "steward",
  "manager",
  "convener",
  "facilitator",
  "participant",
  "service",
]);
export type NetworkCommandGrantRole = z.infer<typeof grantRoleSchema>;

export const grantChangeSchema = z
  .object({
    subject: networkIdSchema,
    role: grantRoleSchema,
    scopes: z.array(networkMcpScopeSchema).min(1).max(6),
    expiresAt: timestampSchema.nullable().optional(),
  })
  .strict();

export const invitationCommandSchema = z
  .object({
    recipientEmail: z.string().trim().toLowerCase().email().max(254),
    role: grantRoleSchema,
    expiresAt: timestampSchema,
  })
  .strict();

export const organizationCommandSchema = z.discriminatedUnion("operation", [
  z
    .object({
      operation: z.literal("organization.update"),
      resource: organizationResourceRefSchema,
      patch: organizationAuthoredPatchSchema,
    })
    .strict(),
  z
    .object({
      operation: z.literal("organization.connect_source"),
      resource: organizationResourceRefSchema,
      source: z
        .object({
          sourceId: networkIdSchema,
          canonicalUrl: httpUrlSchema,
          method: z.enum(["domain", "invitation", "manual_review"]),
          rights: z.string().trim().min(1).max(500),
        })
        .strict(),
    })
    .strict(),
  z
    .object({
      operation: z.literal("organization.publish"),
      resource: organizationResourceRefSchema,
    })
    .strict(),
  z
    .object({
      operation: z.literal("organization.grant"),
      resource: organizationResourceRefSchema,
      grant: grantChangeSchema,
    })
    .strict(),
  z
    .object({
      operation: z.literal("organization.invite"),
      resource: organizationResourceRefSchema,
      invitation: invitationCommandSchema,
    })
    .strict(),
]);

export const spaceCommandSchema = z.discriminatedUnion("operation", [
  z
    .object({
      operation: z.literal("space.update"),
      resource: spaceResourceRefSchema,
      patch: spaceAuthoredPatchSchema,
    })
    .strict(),
  z
    .object({
      operation: z.literal("space.lifecycle"),
      resource: spaceResourceRefSchema,
      status: z.enum(["planned", "active", "paused", "closed"]),
    })
    .strict(),
  z
    .object({
      operation: z.literal("space.accept_request"),
      resource: spaceResourceRefSchema,
      requestId: networkIdSchema,
      decision: z.enum(["accepted", "declined"]),
      conditions: z.array(nonEmptyPatchString(500)).max(20).optional(),
    })
    .strict(),
  z
    .object({
      operation: z.literal("space.grant"),
      resource: spaceResourceRefSchema,
      grant: grantChangeSchema,
    })
    .strict(),
  z
    .object({
      operation: z.literal("space.invite"),
      resource: spaceResourceRefSchema,
      invitation: invitationCommandSchema,
    })
    .strict(),
]);

export const cohortCommandSchema = z.discriminatedUnion("operation", [
  z
    .object({
      operation: z.literal("cohort.update"),
      resource: cohortResourceRefSchema,
      patch: cohortAuthoredPatchSchema,
    })
    .strict(),
  z
    .object({
      operation: z.literal("cohort.invite"),
      resource: cohortResourceRefSchema,
      invitation: invitationCommandSchema,
    })
    .strict(),
  z
    .object({
      operation: z.literal("cohort.grant"),
      resource: cohortResourceRefSchema,
      grant: grantChangeSchema,
    })
    .strict(),
  z
    .object({
      operation: z.literal("cohort.close"),
      resource: cohortResourceRefSchema,
    })
    .strict(),
  z
    .object({
      operation: z.literal("cohort.request_space"),
      resource: cohortResourceRefSchema,
      spaceId: networkIdSchema,
      requestedWindow: z.string().trim().min(1).max(240),
      approximateGroupSize: z.number().int().min(1).max(10_000),
      accessOrEquipmentNeeds: z.array(nonEmptyPatchString(500)).max(20),
      purposeSummary: z.string().trim().min(1).max(1000),
    })
    .strict(),
]);

export const networkMcpCommandSchema = z.union([
  organizationCommandSchema,
  spaceCommandSchema,
  cohortCommandSchema,
]);
export type NetworkMcpCommand = z.infer<typeof networkMcpCommandSchema>;

export const networkRevisionSchema = z
  .object({
    id: revisionIdSchema,
    resource: networkResourceRefSchema,
    revision: revisionNumberSchema,
    actor: networkIdSchema,
    reason: z.string().trim().min(1).max(500),
    changedFields: z.array(z.string().trim().min(1).max(240)).max(100),
    requestId: z.string().trim().min(1).max(200),
    sourceRefs: z.array(networkIdSchema).max(100),
    committedAt: timestampSchema,
  })
  .strict();
export type NetworkRevision = z.infer<typeof networkRevisionSchema>;

export const networkMcpPreviewInputSchema = z
  .object({
    command: networkMcpCommandSchema,
    expectedRevision: revisionNumberSchema,
    idempotencyKey: idempotencyKeySchema,
  })
  .strict();
export type NetworkMcpPreviewInput = z.infer<
  typeof networkMcpPreviewInputSchema
>;

export const networkMcpCommitInputSchema = z
  .object({
    command: networkMcpCommandSchema,
    expectedRevision: revisionNumberSchema,
    idempotencyKey: idempotencyKeySchema,
    previewId: revisionIdSchema,
    previewDigest: z
      .string()
      .trim()
      .regex(HEX_64_PATTERN, "Invalid preview digest"),
    confirmation: z.literal(true),
  })
  .strict();
export type NetworkMcpCommitInput = z.infer<typeof networkMcpCommitInputSchema>;

export const networkMcpPreviewOutputSchema = z
  .object({
    contractVersion: z.literal(NETWORK_MCP_CONTRACT_VERSION),
    previewId: revisionIdSchema,
    previewDigest: z.string().regex(HEX_64_PATTERN),
    resource: networkResourceRefSchema,
    operation: z.string().trim().min(1).max(80),
    baseRevision: revisionNumberSchema,
    proposedRevision: revisionNumberSchema,
    changedFields: z.array(z.string().trim().min(1).max(240)).max(100),
    publicImpact: z.enum(["none", "projection", "publication", "withdrawal"]),
    warnings: z.array(z.string().trim().min(1).max(500)).max(20),
    expiresAt: timestampSchema,
    requiresConfirmation: z.literal(true),
  })
  .strict();
export type NetworkMcpPreviewOutput = z.infer<
  typeof networkMcpPreviewOutputSchema
>;

export const networkMcpCommitOutputSchema = z
  .object({
    contractVersion: z.literal(NETWORK_MCP_CONTRACT_VERSION),
    status: z.enum(["committed", "replayed"]),
    resource: networkResourceRefSchema,
    operation: z.string().trim().min(1).max(80),
    idempotencyKey: idempotencyKeySchema,
    revision: networkRevisionSchema,
    publicImpact: z.enum(["none", "projection", "publication", "withdrawal"]),
    invalidationTags: z.array(z.string().trim().min(1).max(240)).max(20),
  })
  .strict();
export type NetworkMcpCommitOutput = z.infer<
  typeof networkMcpCommitOutputSchema
>;

export const networkMcpResourceUriSchema = z
  .string()
  .regex(/^buffalo:\/\/(organizations|spaces|cohorts)\/[A-Za-z0-9%._~:-]+$/u);

export function networkMcpResourceUri(
  kind: NetworkResourceKind,
  id: string,
): string {
  const parsedId = networkIdSchema.parse(id);
  const collection = `${kind}s`;
  return networkMcpResourceUriSchema.parse(
    `buffalo://${collection}/${encodeURIComponent(parsedId)}`,
  );
}

export const networkOpenSourceBoundarySchema = z
  .object({
    contractVersion: z.literal(NETWORK_MCP_CONTRACT_VERSION),
    license: z.literal("MIT"),
    open: z.array(z.string().trim().min(1).max(240)).min(1).max(100),
    operatedOnly: z.array(z.string().trim().min(1).max(240)).max(100),
    portability: z
      .object({
        exports: z.literal(true),
        imports: z.literal(true),
        signedPublicFeeds: z.literal(true),
        sharedPrivateState: z.literal(false),
      })
      .strict(),
  })
  .strict();
export type NetworkOpenSourceBoundary = z.infer<
  typeof networkOpenSourceBoundarySchema
>;

export const NETWORK_OPEN_SOURCE_BOUNDARY =
  networkOpenSourceBoundarySchema.parse({
    contractVersion: NETWORK_MCP_CONTRACT_VERSION,
    license: "MIT",
    open: [
      "versioned domain and MCP contracts",
      "pure validation and authorization policies",
      "aggregate repository interfaces",
      "reference server and embed adapters",
      "export, import, and conformance tooling",
      "signed public feed contracts",
    ],
    operatedOnly: [
      "production credentials and private records",
      "licensed or contract-restricted source data",
      "live compiled Buffalo dataset and editorial queues",
      "private abuse and evaluation records",
    ],
    portability: {
      exports: true,
      imports: true,
      signedPublicFeeds: true,
      sharedPrivateState: false,
    },
  });

export type NetworkId = z.infer<typeof networkIdSchema>;
export type NetworkSlug = z.infer<typeof networkSlugSchema>;
export type NetworkGrantChange = z.infer<typeof grantChangeSchema>;
