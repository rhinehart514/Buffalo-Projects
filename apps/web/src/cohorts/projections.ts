import { z } from "zod";

import {
  cohortIdSchema,
  cohortLifecycleSchema,
  cohortMeetingSummarySchema,
  cohortNotificationPermissionSchema,
  cohortParticipantRoleSchema,
  cohortParticipantStatusSchema,
  cohortRecordSchema,
  cohortTimestampSchema,
  type CohortMeetingV1,
  type CohortParticipantV1,
  type CohortRecordV1,
  type CohortSpaceRequestV1,
} from "./contracts";
import { isPublicCohortSummary, publicSpaceRequestFields } from "./policy";

export const COHORT_PUBLIC_PROJECTION_VERSION = "1.0.0" as const;

const publicSummarySchema = z
  .object({
    schemaVersion: z.literal(1),
    projectionVersion: z.literal(COHORT_PUBLIC_PROJECTION_VERSION),
    kind: z.literal("cohort-public-summary"),
    generatedAt: cohortTimestampSchema,
    id: cohortIdSchema,
    slug: z.string().nullable(),
    name: z.string().min(1),
    lifecycle: cohortLifecycleSchema,
    visibility: z.literal("public-summary"),
    convenerOrganizationId: cohortIdSchema.nullable(),
    purpose: z.string().nullable(),
    cadence: z.string().nullable(),
    nextMeeting: cohortMeetingSummarySchema.nullable(),
    acceptedSpaceIds: z.array(cohortIdSchema),
    revision: z.number().int().positive(),
  })
  .strict();

export type CohortPublicSummaryV1 = z.infer<typeof publicSummarySchema>;

const participantProjectionSchema = z
  .object({
    id: cohortIdSchema,
    role: cohortParticipantRoleSchema,
    status: cohortParticipantStatusSchema,
    notificationPermission: cohortNotificationPermissionSchema,
    publicDisplay: z
      .object({
        enabled: z.boolean(),
        name: z.string().nullable(),
      })
      .strict(),
  })
  .strict();
export type CohortParticipantProjectionV1 = z.infer<
  typeof participantProjectionSchema
>;

const privateMeetingProjectionSchema = z
  .object({
    id: cohortIdSchema,
    title: z.string().min(1),
    startsAt: cohortTimestampSchema,
    endsAt: cohortTimestampSchema,
    provider: z.enum(["external", "livekit"]),
    meetingUrl: z.string().url().nullable(),
    status: z.enum(["scheduled", "cancelled", "completed"]),
  })
  .strict();
export type CohortPrivateMeetingProjectionV1 = z.infer<
  typeof privateMeetingProjectionSchema
>;

const privateRequestProjectionSchema = z
  .object({
    id: cohortIdSchema,
    cohortId: cohortIdSchema,
    spaceId: cohortIdSchema,
    requestedWindow: z
      .object({
        startsAt: cohortTimestampSchema,
        endsAt: cohortTimestampSchema,
      })
      .strict(),
    approximateGroupSize: z.number().int().positive(),
    requiredAccessOrEquipment: z.array(z.string()),
    purposeSummary: z.string().min(1),
    state: z.enum(["pending", "accepted", "declined", "expired", "cancelled"]),
    operatorResponse: z
      .object({
        respondedAt: cohortTimestampSchema,
        respondedBySubjectId: z.literal("redacted"),
        message: z.string().nullable(),
        conditions: z.array(z.string()),
      })
      .strict()
      .nullable(),
    expiresAt: cohortTimestampSchema.nullable(),
  })
  .strict();
export type CohortPrivateSpaceRequestProjectionV1 = z.infer<
  typeof privateRequestProjectionSchema
>;

export interface CohortPrivateProjectionV1 {
  readonly schemaVersion: 1;
  readonly projectionVersion: typeof COHORT_PUBLIC_PROJECTION_VERSION;
  readonly kind: "cohort-private";
  readonly generatedAt: string;
  readonly cohort: CohortRecordV1;
  readonly participants: readonly CohortParticipantProjectionV1[];
  readonly meetings: readonly CohortPrivateMeetingProjectionV1[];
  readonly spaceRequests: readonly CohortPrivateSpaceRequestProjectionV1[];
}

function freezeDeep<T>(value: T, seen: WeakSet<object> = new WeakSet()): T {
  if (typeof value !== "object" || value === null || seen.has(value)) {
    return value;
  }
  seen.add(value);
  for (const nested of Object.values(value)) {
    freezeDeep(nested, seen);
  }
  Object.freeze(value);
  return value;
}

/**
 * Compile only the intentionally public fields. No participant, grant,
 * invitation, revision, contact, or meeting-link value is copied here.
 */
export function projectPublicCohortSummary(
  cohort: CohortRecordV1,
  options: { readonly generatedAt?: string } = {},
): CohortPublicSummaryV1 | null {
  if (!isPublicCohortSummary(cohort)) {
    return null;
  }
  const projection = publicSummarySchema.parse({
    schemaVersion: 1,
    projectionVersion: COHORT_PUBLIC_PROJECTION_VERSION,
    kind: "cohort-public-summary",
    generatedAt: options.generatedAt ?? new Date().toISOString(),
    id: cohort.id,
    slug: cohort.slug,
    name: cohort.name,
    lifecycle: cohort.lifecycle,
    visibility: cohort.visibility,
    convenerOrganizationId: cohort.convenerOrganizationId,
    purpose: cohort.purpose,
    cadence: cohort.cadence,
    nextMeeting: cohort.nextMeeting,
    acceptedSpaceIds: cohort.acceptedSpaceIds,
    revision: cohort.revision,
  });
  return freezeDeep(projection);
}

/** A member projection excludes the subject binding and all audit fields. */
export function projectParticipantForCohort(
  participant: CohortParticipantV1,
): CohortParticipantProjectionV1 {
  return freezeDeep(
    participantProjectionSchema.parse({
      id: participant.id,
      role: participant.role,
      status: participant.status,
      notificationPermission: participant.notificationPermission,
      publicDisplay: participant.publicDisplay,
    }),
  );
}

/** Public summaries may show only participant-chosen display names. */
export function projectPublicParticipantDisplay(
  participant: CohortParticipantV1,
): { readonly name: string } | null {
  if (
    participant.status !== "active" ||
    !participant.publicDisplay.enabled ||
    !participant.publicDisplay.name
  ) {
    return null;
  }
  return { name: participant.publicDisplay.name };
}

function projectPrivateMeeting(
  meeting: CohortMeetingV1,
): CohortPrivateMeetingProjectionV1 {
  return privateMeetingProjectionSchema.parse({
    id: meeting.id,
    title: meeting.title,
    startsAt: meeting.startsAt,
    endsAt: meeting.endsAt,
    provider: meeting.provider,
    meetingUrl: meeting.meetingUrl,
    status: meeting.status,
  });
}

function projectPrivateSpaceRequest(
  request: CohortSpaceRequestV1,
): CohortPrivateSpaceRequestProjectionV1 {
  return privateRequestProjectionSchema.parse(
    publicSpaceRequestFields(request),
  );
}

/**
 * Private read projection for an already-authorized Cohort member. It keeps
 * private meeting links available to members while omitting subject bindings,
 * invitation token digests, contacts, and revision/audit details.
 */
export function projectPrivateCohort(
  cohort: CohortRecordV1,
  participants: readonly CohortParticipantV1[],
  meetings: readonly CohortMeetingV1[],
  spaceRequests: readonly CohortSpaceRequestV1[],
  options: { readonly generatedAt?: string } = {},
): CohortPrivateProjectionV1 {
  cohortRecordSchema.parse(cohort);
  const projection: CohortPrivateProjectionV1 = {
    schemaVersion: 1,
    projectionVersion: COHORT_PUBLIC_PROJECTION_VERSION,
    kind: "cohort-private",
    generatedAt: options.generatedAt ?? new Date().toISOString(),
    cohort,
    participants: participants.map(projectParticipantForCohort),
    meetings: meetings.map(projectPrivateMeeting),
    spaceRequests: spaceRequests.map(projectPrivateSpaceRequest),
  };
  return freezeDeep(projection);
}

/**
 * A public summary's intentionally small field set is regression-checked by
 * this helper. It is useful to adapters before sending a response to a
 * browser, embed, or public MCP client.
 */
export function serializePublicCohortSummary(
  cohort: CohortRecordV1,
  options: { readonly generatedAt?: string } = {},
): Record<string, unknown> | null {
  const projection = projectPublicCohortSummary(cohort, options);
  return projection ? { ...projection } : null;
}

/** No accidental raw child record can be passed as a public summary. */
export function isPublicCohortSummaryProjection(
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- This guard validates an untrusted projection before public use.
  value: unknown,
): value is CohortPublicSummaryV1 {
  return publicSummarySchema.safeParse(value).success;
}

export function isPrivateCohortProjection(
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- This guard validates an untrusted projection before private use.
  value: unknown,
): value is CohortPrivateProjectionV1 {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  if (
    candidate["schemaVersion"] !== 1 ||
    candidate["projectionVersion"] !== COHORT_PUBLIC_PROJECTION_VERSION ||
    candidate["kind"] !== "cohort-private"
  ) {
    return false;
  }
  return (
    cohortRecordSchema.safeParse(candidate["cohort"]).success &&
    Array.isArray(candidate["participants"]) &&
    candidate["participants"].every(
      (item) => participantProjectionSchema.safeParse(item).success,
    ) &&
    Array.isArray(candidate["meetings"]) &&
    candidate["meetings"].every(
      (item) => privateMeetingProjectionSchema.safeParse(item).success,
    ) &&
    Array.isArray(candidate["spaceRequests"]) &&
    candidate["spaceRequests"].every(
      (item) => privateRequestProjectionSchema.safeParse(item).success,
    )
  );
}
