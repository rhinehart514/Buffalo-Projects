import { z } from "zod";

/**
 * Cohorts deliberately have their own versioned wire contract.  This keeps a
 * private continuation record independent from the legacy `cohortInterest`
 * consent records and from Builder, Project, and membership storage.
 */
export const COHORT_SCHEMA_VERSION = 1 as const;
export const COHORT_CONTRACT_VERSION = "1.0.0" as const;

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
export type CohortVisibility = z.infer<typeof cohortVisibilitySchema>;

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
export type CohortMeetingSummaryV1 = z.infer<typeof cohortMeetingSummarySchema>;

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
export type CohortNotificationPermission = z.infer<
  typeof cohortNotificationPermissionSchema
>;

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
export type CohortGrantStatus = z.infer<typeof cohortGrantStatusSchema>;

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
export type CohortInvitationStatus = z.infer<
  typeof cohortInvitationStatusSchema
>;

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

export const cohortMeetingStatusSchema = z.enum([
  "scheduled",
  "cancelled",
  "completed",
]);
export type CohortMeetingStatus = z.infer<typeof cohortMeetingStatusSchema>;

export const cohortMeetingProviderSchema = z.enum(["external", "livekit"]);
export type CohortMeetingProvider = z.infer<typeof cohortMeetingProviderSchema>;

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
    if (meeting.provider === "external" && !meeting.meetingUrl) {
      context.addIssue({
        code: "custom",
        path: ["meetingUrl"],
        message: "external meetings require a meeting URL",
      });
    }
  });
export type CohortMeetingV1 = z.infer<typeof cohortMeetingSchema>;

export const cohortSpaceRequestStateSchema = z.enum([
  "pending",
  "accepted",
  "declined",
  "expired",
  "cancelled",
]);
export type CohortSpaceRequestState = z.infer<
  typeof cohortSpaceRequestStateSchema
>;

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

export const cohortSpaceRequestResponseSchema = z
  .object({
    respondedAt: cohortTimestampSchema,
    respondedBySubjectId: cohortIdSchema,
    message: optionalText(2_000),
    conditions: strictStringArray(32, 500),
  })
  .strict();

export const cohortSpaceRequestSchema = z
  .object({
    schemaVersion: z.literal(COHORT_SCHEMA_VERSION),
    id: cohortIdSchema,
    cohortId: cohortIdSchema,
    spaceId: cohortIdSchema,
    requestedWindow: cohortRequestedWindowSchema,
    approximateGroupSize: z.number().int().positive().max(10_000),
    requiredAccessOrEquipment: strictStringArray(32, 500),
    purposeSummary: nonEmptyText(2_000),
    /** Private contact shared for this request only. */
    contact: cohortRequestContactSchema,
    state: cohortSpaceRequestStateSchema,
    operatorResponse: cohortSpaceRequestResponseSchema.nullable(),
    expiresAt: cohortTimestampSchema.nullable(),
    createdBySubjectId: cohortIdSchema,
    createdAt: cohortTimestampSchema,
    updatedAt: cohortTimestampSchema,
    revision: z.number().int().positive(),
  })
  .strict()
  .superRefine((request, context) => {
    if (request.state === "accepted" || request.state === "declined") {
      if (!request.operatorResponse) {
        context.addIssue({
          code: "custom",
          path: ["operatorResponse"],
          message: "an operator response is required",
        });
      }
    }
    if (request.state === "pending" && request.operatorResponse) {
      context.addIssue({
        code: "custom",
        path: ["operatorResponse"],
        message: "pending requests cannot have an operator response",
      });
    }
  });
export type CohortSpaceRequestV1 = z.infer<typeof cohortSpaceRequestSchema>;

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
    exportVersion: z.literal(COHORT_CONTRACT_VERSION),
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
        spaceRequests: z.array(cohortSpaceRequestSchema),
        grants: z.array(cohortGrantSchema),
        invitations: z.array(cohortInvitationSchema),
      })
      .strict(),
  })
  .strict();
export type CohortExportV1 = z.infer<typeof cohortExportSchema>;

// oxlint-disable-next-line anti-slop/no-unknown-parameters -- This parser validates untrusted contract input before it receives a domain type.
export function parseCohortRecord(value: unknown): CohortRecordV1 {
  return cohortRecordSchema.parse(value);
}

// oxlint-disable-next-line anti-slop/no-unknown-parameters -- This parser validates untrusted contract input before it receives a domain type.
export function parseCohortParticipant(value: unknown): CohortParticipantV1 {
  return cohortParticipantSchema.parse(value);
}

// oxlint-disable-next-line anti-slop/no-unknown-parameters -- This parser validates untrusted contract input before it receives a domain type.
export function parseCohortGrant(value: unknown): CohortGrantV1 {
  return cohortGrantSchema.parse(value);
}

// oxlint-disable-next-line anti-slop/no-unknown-parameters -- This parser validates untrusted contract input before it receives a domain type.
export function parseCohortInvitation(value: unknown): CohortInvitationV1 {
  return cohortInvitationSchema.parse(value);
}

// oxlint-disable-next-line anti-slop/no-unknown-parameters -- This parser validates untrusted contract input before it receives a domain type.
export function parseCohortMeeting(value: unknown): CohortMeetingV1 {
  return cohortMeetingSchema.parse(value);
}

// oxlint-disable-next-line anti-slop/no-unknown-parameters -- This parser validates untrusted contract input before it receives a domain type.
export function parseCohortSpaceRequest(value: unknown): CohortSpaceRequestV1 {
  return cohortSpaceRequestSchema.parse(value);
}

// oxlint-disable-next-line anti-slop/no-unknown-parameters -- This parser validates untrusted contract input before it receives a domain type.
export function parseCohortRevision(value: unknown): CohortRevisionV1 {
  return cohortRevisionSchema.parse(value);
}

// oxlint-disable-next-line anti-slop/no-unknown-parameters -- This parser validates untrusted contract input before it receives a domain type.
export function parseCohortExport(value: unknown): CohortExportV1 {
  return cohortExportSchema.parse(value);
}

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
