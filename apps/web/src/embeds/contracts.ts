import { z } from "zod";

import { isAllowedExactHttpsOrigin } from "./origins";

/**
 * The embed boundary is intentionally smaller than any Organization, Space,
 * or Cohort record.  An adapter must produce this public projection before a
 * value can cross the iframe boundary.
 */
export const EMBED_SCHEMA_VERSION = 1 as const;

export const EMBED_PROJECTION_VERSIONS = {
  organization: "organization.v1",
  space: "space.v1",
  cohort: "cohort.v1",
} as const;

export type EmbedResourceType = keyof typeof EMBED_PROJECTION_VERSIONS;
export type EmbedProjectionVersion =
  (typeof EMBED_PROJECTION_VERSIONS)[EmbedResourceType];

export const embedResourceTypeSchema = z.enum([
  "organization",
  "space",
  "cohort",
]);

export const embedProjectionVersionSchema = z.enum([
  "organization.v1",
  "space.v1",
  "cohort.v1",
]);

export const embedSectionSchema = z.enum([
  "identity",
  "activity",
  "availability",
  "participation",
  "cohort",
]);

export type EmbedSection = z.infer<typeof embedSectionSchema>;

export const embedThemeSchema = z.enum(["light", "dark", "system"]);
export type EmbedTheme = z.infer<typeof embedThemeSchema>;

export const embedLocaleSchema = z.enum(["en", "en-US"]);
export type EmbedLocale = z.infer<typeof embedLocaleSchema>;

const nonEmptyText = (max: number) => z.string().trim().min(1).max(max);

const resourceIdSchema = z
  .string()
  .regex(/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/);

const safeHttpsUrlSchema = z
  .string()
  .url()
  .refine((value) => {
    try {
      const parsed = new URL(value);
      return (
        parsed.protocol === "https:" &&
        parsed.username === "" &&
        parsed.password === "" &&
        !parsed.hostname.includes("*") &&
        parsed.pathname === "/" &&
        parsed.search === "" &&
        parsed.hash === ""
      );
    } catch {
      return false;
    }
  }, "Expected an HTTPS origin URL");

const publicUrlSchema = z
  .string()
  .url()
  .refine((value) => {
    try {
      const parsed = new URL(value);
      return (
        parsed.protocol === "https:" &&
        parsed.username === "" &&
        parsed.password === "" &&
        !parsed.hostname.includes("*")
      );
    } catch {
      return false;
    }
  }, "Expected an HTTPS URL");

const dateStringSchema = z.string().refine((value) => {
  const time = Date.parse(value);
  return Number.isFinite(time);
}, "Expected an ISO date");

const publicLinkSchema = z
  .object({
    label: nonEmptyText(120),
    href: publicUrlSchema,
  })
  .strict();

const publicActivityItemSchema = z
  .object({
    kind: z.enum(["job", "event"]),
    title: nonEmptyText(180),
    href: publicUrlSchema,
    summary: z.string().trim().max(400).nullable(),
    dateLabel: z.string().trim().max(120).nullable(),
    sourceLabel: nonEmptyText(120).nullable(),
  })
  .strict();

const publicIdentitySectionSchema = z
  .object({
    description: z.string().trim().max(2_000).nullable(),
    links: z.array(publicLinkSchema).max(12),
  })
  .strict();

const publicActivitySectionSchema = z
  .object({
    jobs: z.array(publicActivityItemSchema).max(24),
    events: z.array(publicActivityItemSchema).max(24),
  })
  .strict();

const publicAvailabilitySectionSchema = z
  .object({
    summary: nonEmptyText(1_000),
    nextAvailableLabel: z.string().trim().max(180).nullable(),
    updatedAt: dateStringSchema.nullable(),
  })
  .strict();

const publicParticipationSectionSchema = z
  .object({
    label: nonEmptyText(120),
    description: z.string().trim().max(600).nullable(),
    href: publicUrlSchema,
  })
  .strict();

const publicCohortSectionSchema = z
  .object({
    summary: nonEmptyText(1_000),
    invitationHref: publicUrlSchema.nullable(),
    invitationLabel: nonEmptyText(120).nullable(),
  })
  .strict();

const publicSectionsSchema = z
  .object({
    identity: publicIdentitySectionSchema.nullable(),
    activity: publicActivitySectionSchema.nullable(),
    availability: publicAvailabilitySectionSchema.nullable(),
    participation: publicParticipationSectionSchema.nullable(),
    cohort: publicCohortSectionSchema.nullable(),
  })
  .strict();

const attributionSchema = z
  .object({
    label: nonEmptyText(160),
    href: publicUrlSchema.nullable(),
    freshnessLabel: z.string().trim().max(180).nullable(),
  })
  .strict();

/**
 * Public projection contract.  This is deliberately strict: passing an
 * unrecognised field (for example a Firebase UID, token, roster, or grant)
 * fails the projection instead of silently widening the public response.
 */
export const publicEmbedProjectionSchema = z
  .object({
    schemaVersion: z.literal(EMBED_SCHEMA_VERSION),
    projectionVersion: embedProjectionVersionSchema,
    resourceType: embedResourceTypeSchema,
    resourceId: resourceIdSchema,
    revision: z.number().int().nonnegative(),
    title: nonEmptyText(240),
    sections: publicSectionsSchema,
    canonicalUrl: publicUrlSchema,
    correctionUrl: publicUrlSchema,
    attribution: attributionSchema,
    generatedAt: dateStringSchema,
  })
  .strict();

export type PublicEmbedProjectionV1 = z.infer<
  typeof publicEmbedProjectionSchema
>;

/**
 * An embed configuration is server-owned.  It is resolved by resource, never
 * accepted as arbitrary JSON in an iframe or script tag.
 */
export const embedConfigurationSchema = z
  .object({
    schemaVersion: z.literal(EMBED_SCHEMA_VERSION),
    id: resourceIdSchema,
    resourceType: embedResourceTypeSchema,
    resourceId: resourceIdSchema,
    projectionVersion: embedProjectionVersionSchema,
    sections: z.array(embedSectionSchema).min(1).max(5),
    theme: embedThemeSchema,
    locale: embedLocaleSchema,
    canonicalAction: z.enum(["same-tab", "new-tab"]),
    allowedOrigins: z.array(safeHttpsUrlSchema).max(32),
    createdAt: dateStringSchema,
    updatedAt: dateStringSchema,
    revokedAt: dateStringSchema.nullable(),
  })
  .strict()
  .superRefine((value, context) => {
    if (
      value.projectionVersion !== EMBED_PROJECTION_VERSIONS[value.resourceType]
    ) {
      context.addIssue({
        code: "custom",
        path: ["projectionVersion"],
        message: "Projection version does not match the resource type",
      });
    }
  });

export type EmbedConfigurationV1 = z.infer<typeof embedConfigurationSchema>;

export interface EmbedConfigurationRepository {
  /** Return only the server-owned configuration for this exact resource. */
  findByResource(
    resourceType: EmbedResourceType,
    resourceId: string,
    // oxlint-disable-next-line anti-slop/no-unknown-returns -- Repository data remains untrusted until the embed schema parses it.
  ): Promise<unknown>;
}

export interface EmbedProjectionRequest {
  configuration: EmbedConfigurationV1;
  /** The request's Origin header, if a browser supplied one. */
  requestOrigin: string | null;
}

export interface EmbedProjectionRepository {
  /** Return a public-safe projection, never a private aggregate. */
  // oxlint-disable-next-line anti-slop/no-unknown-returns -- Adapter projections remain untrusted until the embed schema parses them.
  getPublicProjection(request: EmbedProjectionRequest): Promise<unknown>;
}

export interface EmbedDependencies {
  configurations: EmbedConfigurationRepository;
  projections: EmbedProjectionRepository;
  now?: () => Date;
}

export interface EmbedMessageV1 {
  type: "buffalo:embed:resize";
  schemaVersion: 1;
  height: number;
}

export const embedMessageSchema = z
  .object({
    type: z.literal("buffalo:embed:resize"),
    schemaVersion: z.literal(EMBED_SCHEMA_VERSION),
    height: z.number().int().min(80).max(4_000),
  })
  .strict();

export function parsePublicEmbedProjection(
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- This parser validates an adapter projection before rendering.
  value: unknown,
): PublicEmbedProjectionV1 | null {
  const parsed = publicEmbedProjectionSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

export function parseEmbedConfiguration(
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- This parser validates repository data before rendering.
  value: unknown,
): EmbedConfigurationV1 | null {
  const parsed = embedConfigurationSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

export function projectionVersionFor(
  resourceType: EmbedResourceType,
): EmbedProjectionVersion {
  return EMBED_PROJECTION_VERSIONS[resourceType];
}

export function isEmbedProjectionForConfiguration(
  projection: PublicEmbedProjectionV1,
  configuration: EmbedConfigurationV1,
): boolean {
  return (
    projection.resourceType === configuration.resourceType &&
    projection.resourceId === configuration.resourceId &&
    projection.projectionVersion === configuration.projectionVersion &&
    projection.projectionVersion ===
      projectionVersionFor(configuration.resourceType)
  );
}

export function parseEmbedMessage(
  origin: string,
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- This parser validates cross-window message data before use.
  data: unknown,
  allowedOrigins: readonly string[],
): EmbedMessageV1 | null {
  if (!isAllowedExactHttpsOrigin(origin, allowedOrigins)) {
    return null;
  }
  const parsed = embedMessageSchema.safeParse(data);
  return parsed.success ? parsed.data : null;
}
