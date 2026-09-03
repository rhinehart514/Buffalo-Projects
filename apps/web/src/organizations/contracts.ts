import {
  organizationAuthoredFieldsSchema,
  organizationCreateInputSchema,
  organizationGrantSchema,
  organizationIdentityResolutionSchema,
  organizationInvitationSchema,
  organizationLinkSchema,
  organizationRecordSchema,
  organizationRevisionSchema,
  organizationSourceConnectionSchema,
  organizationUpdateInputSchema,
  type OrganizationAuthoredFields,
  type OrganizationCreateInput,
  type OrganizationGrant,
  type OrganizationIdentityResolution,
  type OrganizationInvitation,
  type OrganizationLink,
  type OrganizationRecord,
  type OrganizationRevision,
  type OrganizationSourceConnection,
  type OrganizationUpdateInput,
} from "@buffalo/schema";
import { z } from "zod";

export const ORGANIZATION_CONTRACT_VERSION = 1 as const;
export const ORGANIZATION_MODULE_VERSION = "1.0.0" as const;

export type OrganizationLinkV1 = Readonly<OrganizationLink>;
export type OrganizationRecordV1 = Omit<
  OrganizationRecord,
  "aliases" | "authoredLinks"
> & {
  readonly aliases: readonly string[];
  readonly authoredLinks: readonly OrganizationLinkV1[];
};
export type OrganizationAuthoredFieldsV1 = OrganizationAuthoredFields;
export type OrganizationCreateInputV1 = OrganizationCreateInput;
export type OrganizationUpdateInputV1 = OrganizationUpdateInput;
export type OrganizationGrantV1 = OrganizationGrant;
export type OrganizationInvitationV1 = OrganizationInvitation;
export type OrganizationRevisionV1 = OrganizationRevision;
export type OrganizationSourceConnectionV1 = OrganizationSourceConnection;
export type OrganizationIdentityResolutionV1 = OrganizationIdentityResolution;

/** The records a public Organization page may join without copying. */
export interface OrganizationJobReferenceV1 {
  readonly recordType: "jobs.opening";
  readonly recordId: string;
  readonly title: string;
  readonly href: string;
  readonly locationLabel: string;
  readonly sourceId: string;
  readonly sourceUrl: string | null;
  readonly observedAt: string;
}

export interface OrganizationEventReferenceV1 {
  readonly recordType: "events.event";
  readonly recordId: string;
  readonly name: string;
  readonly href: string;
  readonly occurrenceDates: readonly string[];
  readonly venueLabel: string | null;
  readonly sourceId: string;
  readonly sourceUrl: string | null;
  readonly observedAt: string;
}

export interface OrganizationSourceReferenceV1 {
  readonly sourceId: string;
  readonly ownerName: string;
  readonly canonicalUrl: string;
  readonly observedAt: string;
  readonly status: "observed" | "connected" | "failed";
}

export interface OrganizationPublicProjectionV1 {
  readonly schemaVersion: typeof ORGANIZATION_CONTRACT_VERSION;
  readonly projectionVersion: "1.0.0";
  readonly generatedAt: string;
  readonly organization: {
    readonly id: string;
    readonly slug: string;
    readonly displayName: string;
    readonly aliases: readonly string[];
    readonly identityState: OrganizationRecordV1["identityState"];
    readonly lifecycle: OrganizationRecordV1["lifecycle"];
    readonly stewardship: OrganizationRecordV1["stewardship"];
    readonly canonicalWebsite: string | null;
    readonly authoredDescription: string | null;
    readonly authoredLinks: readonly OrganizationLinkV1[];
    readonly revision: number;
  };
  /** References retain Jobs ownership and lifecycle in the Jobs module. */
  readonly jobs: readonly OrganizationJobReferenceV1[];
  /** References retain Events ownership and lifecycle in the Events module. */
  readonly events: readonly OrganizationEventReferenceV1[];
  readonly sources: readonly OrganizationSourceReferenceV1[];
  /** Publicly evidenced labels only; no invented headquarters geometry. */
  readonly observedLocations: readonly string[];
  readonly corrections: {
    readonly href: string;
    readonly note: string;
  };
}

export const organizationPublicProjectionSchema = z
  .object({
    schemaVersion: z.literal(1),
    projectionVersion: z.literal("1.0.0"),
    generatedAt: z.string(),
    organization: z
      .object({
        id: z.string(),
        slug: z.string(),
        displayName: z.string(),
        aliases: z.array(z.string()),
        identityState: z.enum(["provisional", "reviewed", "contested"]),
        lifecycle: z.enum(["active", "inactive", "closed"]),
        stewardship: z.enum(["unclaimed", "pending", "stewarded", "disputed"]),
        canonicalWebsite: z.string().nullable(),
        authoredDescription: z.string().nullable(),
        authoredLinks: z.array(organizationLinkSchema),
        revision: z.number().int().nonnegative(),
      })
      .strict(),
    jobs: z.array(
      z
        .object({
          recordType: z.literal("jobs.opening"),
          recordId: z.string(),
          title: z.string(),
          href: z.string(),
          locationLabel: z.string(),
          sourceId: z.string(),
          sourceUrl: z.string().nullable(),
          observedAt: z.string(),
        })
        .strict(),
    ),
    events: z.array(
      z
        .object({
          recordType: z.literal("events.event"),
          recordId: z.string(),
          name: z.string(),
          href: z.string(),
          occurrenceDates: z.array(z.string()),
          venueLabel: z.string().nullable(),
          sourceId: z.string(),
          sourceUrl: z.string().nullable(),
          observedAt: z.string(),
        })
        .strict(),
    ),
    sources: z.array(
      z
        .object({
          sourceId: z.string(),
          ownerName: z.string(),
          canonicalUrl: z.string(),
          observedAt: z.string(),
          status: z.enum(["observed", "connected", "failed"]),
        })
        .strict(),
    ),
    observedLocations: z.array(z.string()),
    corrections: z.object({ href: z.string(), note: z.string() }).strict(),
  })
  .strict();

export interface OrganizationRevisionCommandV1 {
  readonly expectedRevision: number;
  readonly reason: string;
  readonly changedFields: readonly string[];
  readonly sourceReferences?: readonly string[];
  readonly requestId?: string;
}

export interface OrganizationIdentityResolutionSetV1 {
  readonly schemaVersion: typeof ORGANIZATION_CONTRACT_VERSION;
  readonly resolutions: readonly OrganizationIdentityResolutionV1[];
}

export interface OrganizationPublicReadSourceV1 {
  readonly listJobs: () => readonly unknown[];
  readonly listEvents: () => readonly unknown[];
}

// oxlint-disable-next-line anti-slop/no-unknown-parameters -- This parser validates untrusted contract input before it receives a domain type.
export function parseOrganizationRecord(value: unknown): OrganizationRecordV1 {
  return organizationRecordSchema.parse(value);
}

export function parseOrganizationCreateInput(
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- This parser validates untrusted contract input before it receives a domain type.
  value: unknown,
): OrganizationCreateInputV1 {
  return organizationCreateInputSchema.parse(value);
}

export function parseOrganizationUpdateInput(
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- This parser validates untrusted contract input before it receives a domain type.
  value: unknown,
): OrganizationUpdateInputV1 {
  return organizationUpdateInputSchema.parse(value);
}

export function parseOrganizationAuthoredFields(
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- This parser validates untrusted contract input before it receives a domain type.
  value: unknown,
): OrganizationAuthoredFieldsV1 {
  return organizationAuthoredFieldsSchema.parse(value);
}

// oxlint-disable-next-line anti-slop/no-unknown-parameters -- This parser validates untrusted contract input before it receives a domain type.
export function parseOrganizationGrant(value: unknown): OrganizationGrantV1 {
  return organizationGrantSchema.parse(value);
}

export function parseOrganizationInvitation(
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- This parser validates untrusted contract input before it receives a domain type.
  value: unknown,
): OrganizationInvitationV1 {
  return organizationInvitationSchema.parse(value);
}

export function parseOrganizationRevision(
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- This parser validates untrusted contract input before it receives a domain type.
  value: unknown,
): OrganizationRevisionV1 {
  return organizationRevisionSchema.parse(value);
}

export function parseOrganizationSourceConnection(
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- This parser validates untrusted contract input before it receives a domain type.
  value: unknown,
): OrganizationSourceConnectionV1 {
  return organizationSourceConnectionSchema.parse(value);
}

export function parseOrganizationIdentityResolution(
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- This parser validates untrusted contract input before it receives a domain type.
  value: unknown,
): OrganizationIdentityResolutionV1 {
  return organizationIdentityResolutionSchema.parse(value);
}

/**
 * Normalizes a record into an immutable value before it crosses a projection
 * or capability boundary. The schema is the authority for allowed fields;
 * freezing prevents an adapter from mutating the caller's aggregate.
 */
export function freezeOrganizationRecord(
  record: OrganizationRecordV1,
): OrganizationRecordV1 {
  return Object.freeze({
    ...record,
    aliases: Object.freeze([...record.aliases]),
    authoredLinks: Object.freeze(
      record.authoredLinks.map((link) => Object.freeze({ ...link })),
    ),
  });
}
