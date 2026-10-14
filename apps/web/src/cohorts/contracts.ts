import { z } from "zod";

/**
 * Cohorts deliberately have their own versioned wire contract.  This keeps a
 * private continuation record independent from the legacy `cohortInterest`
 * consent records and from Builder, Project, and membership storage.
 */
export const COHORT_SCHEMA_VERSION = 1 as const;
/** Version 2 exports only Cohort-owned records; Space queues remain Space-owned. */
export const COHORT_EXPORT_VERSION = "2.1.0" as const;

const opaqueIdPattern = /^[A-Za-z0-9][A-Za-z0-9:_-]{0,199}$/u;
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;

export const cohortIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(200)
  .regex(opaqueIdPattern, "must be an opaque identifier");

export const cohortSlugSchema = z
  .string()
  .trim()
  .min(1)
  .max(120)
  .regex(slugPattern, "must be a lowercase slug")
  .nullable();

export const cohortTimestampSchema = z
  .string()
  .refine(
    (value) => value.trim().length > 0 && Number.isFinite(Date.parse(value)),
    "must be an ISO timestamp",
  );

const nonEmptyText = (max: number) => z.string().trim().min(1).max(max);

const optionalText = (max: number) => z.string().trim().max(max).nullable();

const strictStringArray = (maxItems: number, maxItemLength: number) =>
  z
    .array(nonEmptyText(maxItemLength))
    .max(maxItems)
    .superRefine((values, context) => {
      if (new Set(values).size !== values.length) {
        context.addIssue({
          code: "custom",
          message: "values must be unique",
        });
      }
    });

export const cohortLifecycleSchema = z.enum([
  "forming",
  "active",
  "paused",
  "closed",
]);
export type CohortLifecycle = z.infer<typeof cohortLifecycleSchema>;

export const cohortVisibilitySchema = z.enum([
  "private",
  "unlisted",
  "public-summary",
]);

export const cohortMeetingSummarySchema = z
  .object({
    startsAt: cohortTimestampSchema,
    endsAt: cohortTimestampSchema,
  })
  .strict()
  .superRefine((meeting, context) => {
    if (Date.parse(meeting.endsAt) <= Date.parse(meeting.startsAt)) {
      context.addIssue({
        code: "custom",
        path: ["endsAt"],
        message: "must be after startsAt",
      });
    }
  });

export const cohortRecordSchema = z
  .object({
    schemaVersion: z.literal(COHORT_SCHEMA_VERSION),
    id: cohortIdSchema,
    slug: cohortSlugSchema,
    name: nonEmptyText(200),
    lifecycle: cohortLifecycleSchema,
    visibility: cohortVisibilitySchema,
    convenerOrganizationId: cohortIdSchema.nullable(),
    purpose: optionalText(2_000),
    cadence: optionalText(500),
    nextMeeting: cohortMeetingSummarySchema.nullable(),
    acceptedSpaceIds: strictStringArray(100, 200),
    createdAt: cohortTimestampSchema,
    updatedAt: cohortTimestampSchema,
    revision: z.number().int().positive(),
  })
  .strict();
export type CohortRecordV1 = z.infer<typeof cohortRecordSchema>;

export const cohortParticipantRoleSchema = z.enum([
  "convener",
  "facilitator",
  "participant",
]);
export type CohortParticipantRole = z.infer<typeof cohortParticipantRoleSchema>;

export const cohortParticipantStatusSchema = z.enum([
  "invited",
  "active",
  "left",
  "removed",
]);
export type CohortParticipantStatus = z.infer<
  typeof cohortParticipantStatusSchema
>;

export const cohortNotificationPermissionSchema = z.enum([
  "none",
  "updates",
  "all",
]);

export const cohortPublicDisplaySchema = z
  .object({
    enabled: z.boolean(),
    name: z.string().trim().max(120).nullable(),
  })
  .strict()
  .superRefine((display, context) => {
    if (display.enabled && !display.name) {
      context.addIssue({
        code: "custom",
        path: ["name"],
        message: "a public display name is required when enabled",
      });
    }
  });

export const cohortParticipantSchema = z
  .object({
    schemaVersion: z.literal(COHORT_SCHEMA_VERSION),
    id: cohortIdSchema,
    cohortId: cohortIdSchema,
    /** This value is private and is never part of a public projection. */
    subjectId: cohortIdSchema,
    role: cohortParticipantRoleSchema,
    status: cohortParticipantStatusSchema,
    notificationPermission: cohortNotificationPermissionSchema,
    publicDisplay: cohortPublicDisplaySchema,
    joinedAt: cohortTimestampSchema,
    updatedAt: cohortTimestampSchema,
    leftAt: cohortTimestampSchema.nullable(),
    revision: z.number().int().positive(),
  })
  .strict();
export type CohortParticipantV1 = z.infer<typeof cohortParticipantSchema>;

export const cohortGrantRoleSchema = cohortParticipantRoleSchema;
export type CohortGrantRole = z.infer<typeof cohortGrantRoleSchema>;

export const cohortGrantStatusSchema = z.enum(["active", "revoked"]);

export const cohortGrantSchema = z
  .object({
    schemaVersion: z.literal(COHORT_SCHEMA_VERSION),
    id: cohortIdSchema,
    resourceType: z.literal("cohort"),
    resourceId: cohortIdSchema,
    subjectType: z.enum(["person", "service"]),
    /** Private subject binding; never serialize from a public projection. */
    subjectId: cohortIdSchema,
    role: cohortGrantRoleSchema,
    scope: strictStringArray(32, 100),
    issuerSubjectId: cohortIdSchema,
    status: cohortGrantStatusSchema,
    effectiveAt: cohortTimestampSchema,
    expiresAt: cohortTimestampSchema.nullable(),
    revokedAt: cohortTimestampSchema.nullable(),
    createdAt: cohortTimestampSchema,
    updatedAt: cohortTimestampSchema,
    revision: z.number().int().positive(),
  })
  .strict()
  .superRefine((grant, context) => {
    if (grant.status === "revoked" && !grant.revokedAt) {
      context.addIssue({
        code: "custom",
        path: ["revokedAt"],
        message: "revoked grants require revokedAt",
      });
    }
    if (grant.status === "active" && grant.revokedAt) {
      context.addIssue({
        code: "custom",
        path: ["revokedAt"],
        message: "active grants cannot have revokedAt",
      });
    }
    if (
      grant.expiresAt &&
      Date.parse(grant.expiresAt) <= Date.parse(grant.effectiveAt)
    ) {
      context.addIssue({
        code: "custom",
        path: ["expiresAt"],
        message: "must be after effectiveAt",
      });
    }
  });
export type CohortGrantV1 = z.infer<typeof cohortGrantSchema>;

export const cohortInvitationStatusSchema = z.enum([
  "pending",
  "accepted",
  "expired",
  "revoked",
]);

export const cohortInvitationSchema = z
  .object({
    schemaVersion: z.literal(COHORT_SCHEMA_VERSION),
    id: cohortIdSchema,
    resourceType: z.literal("cohort"),
    resourceId: cohortIdSchema,
    /** A one-way token digest. The bearer token is never stored. */
    tokenHash: z.string().trim().min(32).max(256),
    /** Private address used only for the explicitly invited interaction. */
    invitedAddress: z.string().trim().min(1).max(320),
    intendedRole: cohortGrantRoleSchema,
    inviterSubjectId: cohortIdSchema,
    expiresAt: cohortTimestampSchema,
    status: cohortInvitationStatusSchema,
    acceptedSubjectId: cohortIdSchema.nullable(),
    createdAt: cohortTimestampSchema,
    acceptedAt: cohortTimestampSchema.nullable(),
    revokedAt: cohortTimestampSchema.nullable(),
    revision: z.number().int().positive(),
  })
  .strict()
  .superRefine((invitation, context) => {
    if (
      invitation.status === "accepted" &&
      (!invitation.acceptedSubjectId || !invitation.acceptedAt)
    ) {
      context.addIssue({
        code: "custom",
        path: ["acceptedSubjectId"],
        message: "accepted invitations require an accepted subject and time",
      });
    }
    if (invitation.status === "revoked" && !invitation.revokedAt) {
      context.addIssue({
        code: "custom",
        path: ["revokedAt"],
        message: "revoked invitations require revokedAt",
      });
    }
    if (
      invitation.status === "pending" &&
      (invitation.acceptedSubjectId ||
        invitation.acceptedAt ||
        invitation.revokedAt)
    ) {
      context.addIssue({
        code: "custom",
        path: ["status"],
        message: "pending invitations cannot carry terminal state fields",
      });
    }
  });
export type CohortInvitationV1 = z.infer<typeof cohortInvitationSchema>;

/**
 * The convener-visible shape of an invitation. tokenHash and subject
 * bindings stay server-side: the digest is a bearer credential even though it
 * is one-way.
 */
export const cohortRedactedInvitationSchema = z
  .object({
    id: cohortIdSchema,
    resourceType: z.literal("cohort"),
    resourceId: cohortIdSchema,
    invitedAddress: z.string().trim().min(1).max(320),
    intendedRole: cohortGrantRoleSchema,
    expiresAt: cohortTimestampSchema,
    status: cohortInvitationStatusSchema,
    accepted: z.boolean(),
    createdAt: cohortTimestampSchema,
    acceptedAt: cohortTimestampSchema.nullable(),
    revokedAt: cohortTimestampSchema.nullable(),
    revision: z.number().int().positive(),
  })
  .strict();
export type CohortRedactedInvitationV1 = z.infer<
  typeof cohortRedactedInvitationSchema
>;

export function redactInvitation<
  T extends Pick<
    CohortInvitationV1,
    | "id"
    | "resourceType"
    | "resourceId"
    | "invitedAddress"
    | "expiresAt"
    | "createdAt"
    | "acceptedAt"
    | "revokedAt"
    | "revision"
  > & { intendedRole: string; status: string },
>(
  invitation: T,
): Omit<CohortRedactedInvitationV1, "intendedRole" | "status"> &
  Pick<T, "intendedRole" | "status"> {
  // tokenHash is deliberately omitted. It is a bearer credential even though
  // it is one-way and cannot be used to reconstruct the invitation token.
  return {
    id: invitation.id,
    resourceType: invitation.resourceType,
    resourceId: invitation.resourceId,
    invitedAddress: invitation.invitedAddress,
    intendedRole: invitation.intendedRole,
    expiresAt: invitation.expiresAt,
    status: invitation.status,
    accepted: invitation.status === "accepted",
    createdAt: invitation.createdAt,
    acceptedAt: invitation.acceptedAt,
    revokedAt: invitation.revokedAt,
    revision: invitation.revision,
  };
}

export const cohortMeetingStatusSchema = z.enum([
  "scheduled",
  "cancelled",
  "completed",
]);

export const cohortMeetingProviderSchema = z.enum([
  "external",
  "livekit",
  "in-person",
]);

export const cohortMeetingSchema = z
  .object({
    schemaVersion: z.literal(COHORT_SCHEMA_VERSION),
    id: cohortIdSchema,
    cohortId: cohortIdSchema,
    title: nonEmptyText(200),
    startsAt: cohortTimestampSchema,
    endsAt: cohortTimestampSchema,
    provider: cohortMeetingProviderSchema,
    /** Private meeting URL. It must never enter a public projection. */
    meetingUrl: z.string().url().nullable(),
    location: optionalText(500).optional(),
    agenda: optionalText(2_000).optional(),
    status: cohortMeetingStatusSchema,
    createdBySubjectId: cohortIdSchema,
    createdAt: cohortTimestampSchema,
    updatedAt: cohortTimestampSchema,
    revision: z.number().int().positive(),
  })
  .strict()
  .superRefine((meeting, context) => {
    if (Date.parse(meeting.endsAt) <= Date.parse(meeting.startsAt)) {
      context.addIssue({
        code: "custom",
        path: ["endsAt"],
        message: "must be after startsAt",
      });
    }
    if (meeting.provider === "in-person" && !meeting.location?.trim()) {
      context.addIssue({
        code: "custom",
        path: ["location"],
        message: "In-person sessions require a meeting location",
      });
    }
    if (meeting.provider === "external" && !meeting.meetingUrl) {
      context.addIssue({
        code: "custom",
        path: ["meetingUrl"],
        message: "external meetings require a meeting URL",
      });
    }
  });
export type CohortMeetingV1 = z.infer<typeof cohortMeetingSchema>;

export const cohortMeetingUpdateSchema = z
  .object({
    title: nonEmptyText(200).optional(),
    startsAt: cohortTimestampSchema.optional(),
    endsAt: cohortTimestampSchema.optional(),
    provider: cohortMeetingProviderSchema.optional(),
    meetingUrl: z.string().url().nullable().optional(),
    location: optionalText(500).optional(),
    agenda: optionalText(2_000).optional(),
    status: cohortMeetingStatusSchema.optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, "Choose a session change");
export type CohortMeetingUpdate = z.infer<typeof cohortMeetingUpdateSchema>;

export const cohortRequestedWindowSchema = z
  .object({
    startsAt: cohortTimestampSchema,
    endsAt: cohortTimestampSchema,
  })
  .strict()
  .superRefine((window, context) => {
    if (Date.parse(window.endsAt) <= Date.parse(window.startsAt)) {
      context.addIssue({
        code: "custom",
        path: ["endsAt"],
        message: "must be after startsAt",
      });
    }
  });

export const cohortRequestContactSchema = z
  .object({
    name: nonEmptyText(120),
    address: z.string().trim().min(1).max(320),
  })
  .strict();

export const cohortRevisionSchema = z
  .object({
    schemaVersion: z.literal(COHORT_SCHEMA_VERSION),
    id: cohortIdSchema,
    aggregateType: z.literal("cohort"),
    aggregateId: cohortIdSchema,
    aggregateRevision: z.number().int().positive(),
    actorSubjectId: cohortIdSchema,
    reason: nonEmptyText(500),
    changedFieldNames: strictStringArray(100, 120),
    requestId: z.string().trim().max(200).nullable(),
    sourceReferences: strictStringArray(32, 500),
    createdAt: cohortTimestampSchema,
  })
  .strict();
export type CohortRevisionV1 = z.infer<typeof cohortRevisionSchema>;

export const cohortCreateCommandSchema = z
  .object({
    schemaVersion: z.literal(COHORT_SCHEMA_VERSION),
    name: nonEmptyText(200),
    slug: cohortSlugSchema,
    visibility: cohortVisibilitySchema,
    convenerOrganizationId: cohortIdSchema.nullable(),
    purpose: optionalText(2_000),
    cadence: optionalText(500),
  })
  .strict();
export type CohortCreateCommandV1 = z.infer<typeof cohortCreateCommandSchema>;

export const cohortRevisionNumberSchema = z.number().int().positive();

export const cohortUpdateCommandSchema = z
  .object({
    schemaVersion: z.literal(COHORT_SCHEMA_VERSION),
    expectedRevision: cohortRevisionNumberSchema,
    name: nonEmptyText(200).optional(),
    slug: cohortSlugSchema.optional(),
    lifecycle: cohortLifecycleSchema.optional(),
    visibility: cohortVisibilitySchema.optional(),
    convenerOrganizationId: cohortIdSchema.nullable().optional(),
    purpose: optionalText(2_000).optional(),
    cadence: optionalText(500).optional(),
    nextMeeting: cohortMeetingSummarySchema.nullable().optional(),
    acceptedSpaceIds: strictStringArray(100, 200).optional(),
  })
  .strict();
export type CohortUpdateCommandV1 = z.infer<typeof cohortUpdateCommandSchema>;

export const cohortParticipantCreateCommandSchema = z
  .object({
    schemaVersion: z.literal(COHORT_SCHEMA_VERSION),
    subjectId: cohortIdSchema,
    role: cohortParticipantRoleSchema,
    notificationPermission: cohortNotificationPermissionSchema,
    publicDisplay: cohortPublicDisplaySchema,
  })
  .strict();
export type CohortParticipantCreateCommandV1 = z.infer<
  typeof cohortParticipantCreateCommandSchema
>;

export const cohortParticipantUpdateCommandSchema = z
  .object({
    schemaVersion: z.literal(COHORT_SCHEMA_VERSION),
    expectedRevision: z.number().int().positive(),
    role: cohortParticipantRoleSchema.optional(),
    status: cohortParticipantStatusSchema.optional(),
    notificationPermission: cohortNotificationPermissionSchema.optional(),
    publicDisplay: cohortPublicDisplaySchema.optional(),
  })
  .strict();
export type CohortParticipantUpdateCommandV1 = z.infer<
  typeof cohortParticipantUpdateCommandSchema
>;

export const cohortMeetingCreateCommandSchema = z
  .object({
    schemaVersion: z.literal(COHORT_SCHEMA_VERSION),
    title: nonEmptyText(200),
    startsAt: cohortTimestampSchema,
    endsAt: cohortTimestampSchema,
    provider: cohortMeetingProviderSchema,
    meetingUrl: z.string().url().nullable(),
    location: optionalText(500).optional(),
    agenda: optionalText(2_000).optional(),
  })
  .strict()
  .superRefine((meeting, context) => {
    if (Date.parse(meeting.endsAt) <= Date.parse(meeting.startsAt)) {
      context.addIssue({
        code: "custom",
        path: ["endsAt"],
        message: "must be after startsAt",
      });
    }
    if (meeting.provider === "in-person" && !meeting.location?.trim()) {
      context.addIssue({
        code: "custom",
        path: ["location"],
        message: "In-person sessions require a meeting location",
      });
    }
    if (meeting.provider === "external" && !meeting.meetingUrl) {
      context.addIssue({
        code: "custom",
        path: ["meetingUrl"],
        message: "external meetings require a meeting URL",
      });
    }
  });
export type CohortMeetingCreateCommandV1 = z.infer<
  typeof cohortMeetingCreateCommandSchema
>;

export const cohortSpaceRequestCreateCommandSchema = z
  .object({
    schemaVersion: z.literal(COHORT_SCHEMA_VERSION),
    spaceId: cohortIdSchema,
    requestedWindow: cohortRequestedWindowSchema,
    approximateGroupSize: z.number().int().positive().max(10_000),
    requiredAccessOrEquipment: strictStringArray(32, 500),
    purposeSummary: nonEmptyText(2_000),
    contact: cohortRequestContactSchema,
    expiresAt: cohortTimestampSchema.nullable(),
  })
  .strict();
export type CohortSpaceRequestCreateCommandV1 = z.infer<
  typeof cohortSpaceRequestCreateCommandSchema
>;

export const cohortExportSchema = z
  .object({
    schemaVersion: z.literal(COHORT_SCHEMA_VERSION),
    exportVersion: z.literal(COHORT_EXPORT_VERSION),
    resourceType: z.literal("cohort"),
    cohortId: cohortIdSchema,
    exportedAt: cohortTimestampSchema,
    exportedBySubjectId: cohortIdSchema,
    exportedRole: cohortGrantRoleSchema,
    data: z
      .object({
        cohort: cohortRecordSchema,
        participants: z.array(cohortParticipantSchema),
        meetings: z.array(cohortMeetingSchema),
        grants: z.array(cohortGrantSchema),
        invitations: z.array(cohortRedactedInvitationSchema),
        sharedWork: z
          .array(
            z
              .object({
                id: z.string().uuid(),
                title: z.string(),
                authorName: z.string(),
                kind: z.enum(["ask", "progress", "resource", "decision"]),
                body: z.string(),
                url: z.string().url().nullable(),
                meetingId: cohortIdSchema.nullable(),
                createdAt: cohortTimestampSchema,
              })
              .strict(),
          )
          .optional(),
      })
      .strict(),
  })
  .strict();
export type CohortExportV1 = z.infer<typeof cohortExportSchema>;

/** Deep JSON-safe guard used by public adapters before serialization. */
// oxlint-disable-next-line anti-slop/no-unknown-parameters -- This guard rejects non-JSON values before public serialization.
export function isJsonSafe(value: unknown): boolean {
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "boolean" ||
    (typeof value === "number" && Number.isFinite(value))
  ) {
    return true;
  }
  if (Array.isArray(value)) {
    return value.every(isJsonSafe);
  }
  if (typeof value !== "object") {
    return false;
  }
  const prototype: unknown = Object.getPrototypeOf(value);
  return (
    (prototype === Object.prototype || prototype === null) &&
    Object.values(value).every(isJsonSafe)
  );
}
