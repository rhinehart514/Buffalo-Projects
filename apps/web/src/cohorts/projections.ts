import { z } from "zod";

import {
  cohortIdSchema,
  cohortMeetingProviderSchema,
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
} from "./contracts";
import { freezeDeep } from "./freezeDeep";
import { isPublicCohortSummary } from "./policy";

export const COHORT_PUBLIC_PROJECTION_VERSION = "1.0.0" as const;
export const COHORT_PRIVATE_PROJECTION_VERSION = "2.1.0" as const;

export const publicSummarySchema = z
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
    isSelf: z.boolean().optional(),
    invitationAddress: z.string().optional(),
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
    provider: cohortMeetingProviderSchema,
    location: z.string().nullable().optional(),
    agenda: z.string().nullable().optional(),
    meetingUrl: z.string().url().nullable(),
    status: z.enum(["scheduled", "cancelled", "completed"]),
  })
  .strict();
export type CohortPrivateMeetingProjectionV1 = z.infer<
  typeof privateMeetingProjectionSchema
>;

export interface CohortPrivateProjectionV1 {
  readonly schemaVersion: 1;
  readonly projectionVersion: typeof COHORT_PRIVATE_PROJECTION_VERSION;
  readonly kind: "cohort-private";
  readonly generatedAt: string;
  readonly cohort: CohortRecordV1;
  readonly participants: readonly CohortParticipantProjectionV1[];
  readonly meetings: readonly CohortPrivateMeetingProjectionV1[];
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
    location: meeting.location ?? null,
    agenda: meeting.agenda ?? null,
    status: meeting.status,
  });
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
  options: {
    readonly generatedAt?: string;
    readonly viewerSubjectId?: string;
    readonly invitationAddresses?: ReadonlyMap<string, string>;
  } = {},
): CohortPrivateProjectionV1 {
  cohortRecordSchema.parse(cohort);
  const projection: CohortPrivateProjectionV1 = {
    schemaVersion: 1,
    projectionVersion: COHORT_PRIVATE_PROJECTION_VERSION,
    kind: "cohort-private",
    generatedAt: options.generatedAt ?? new Date().toISOString(),
    cohort,
    participants: participants.map((participant) => {
      const projected = {
        ...projectParticipantForCohort(participant),
        isSelf: participant.subjectId === options.viewerSubjectId,
      };
      const address = options.invitationAddresses?.get(participant.subjectId);
      if (address) {
        return { ...projected, invitationAddress: address };
      }
      return projected;
    }),
    meetings: meetings.map(projectPrivateMeeting),
  };
  return freezeDeep(projection);
}

/** No accidental raw child record can be passed as a public summary. */
export function isPublicCohortSummaryProjection(
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- This guard validates an untrusted projection before public use.
  value: unknown,
): value is CohortPublicSummaryV1 {
  return publicSummarySchema.safeParse(value).success;
}
