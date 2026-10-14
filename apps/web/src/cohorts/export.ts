import {
  cohortExportSchema,
  COHORT_EXPORT_VERSION,
  type CohortExportV1,
  type CohortGrantV1,
  type CohortGrantRole,
  type CohortInvitationV1,
  type CohortMeetingV1,
  type CohortParticipantV1,
  type CohortRecordV1,
  redactInvitation,
} from "./contracts";
import { freezeDeep } from "./freezeDeep";
import { assertRoleCanPerform } from "./policy";

export interface CohortExportInput {
  readonly cohort: CohortRecordV1;
  readonly participants: readonly CohortParticipantV1[];
  readonly meetings: readonly CohortMeetingV1[];
  readonly grants: readonly CohortGrantV1[];
  readonly invitations: readonly CohortInvitationV1[];
  readonly actorSubjectId: string;
  readonly actorRole: CohortGrantRole;
  readonly exportedAt?: string;
}

/**
 * Build a portable export from an already-authorized read. A convener may
 * export the aggregate; a facilitator receives operational records only; a
 * participant receives their own participant records and meetings.
 * Invitations and grants are never included for non-conveners.
 */
export function buildCohortExport(input: CohortExportInput): CohortExportV1 {
  assertRoleCanPerform(input.actorRole, "export-own");
  if (input.actorRole === "convener") {
    assertRoleCanPerform(input.actorRole, "export-full");
  }

  const participants =
    input.actorRole === "convener"
      ? [...input.participants]
      : input.participants.filter(
          (participant) => participant.subjectId === input.actorSubjectId,
        );

  const exportRecord = cohortExportSchema.parse({
    schemaVersion: 1,
    exportVersion: COHORT_EXPORT_VERSION,
    resourceType: "cohort",
    cohortId: input.cohort.id,
    exportedAt: input.exportedAt ?? new Date().toISOString(),
    exportedBySubjectId: input.actorSubjectId,
    exportedRole: input.actorRole,
    data: {
      cohort: input.cohort,
      participants,
      meetings: [...input.meetings],
      grants: input.actorRole === "convener" ? [...input.grants] : [],
      // Even a convener's export never carries invitation token digests.
      invitations:
        input.actorRole === "convener"
          ? input.invitations.map(redactInvitation)
          : [],
    },
  });
  return freezeDeep(exportRecord);
}
