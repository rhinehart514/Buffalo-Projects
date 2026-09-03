import {
  cohortExportSchema,
  type CohortExportV1,
  type CohortGrantV1,
  type CohortGrantRole,
  type CohortInvitationV1,
  type CohortMeetingV1,
  type CohortParticipantV1,
  type CohortRecordV1,
  type CohortSpaceRequestV1,
} from "./contracts";
import { assertRoleCanPerform } from "./policy";

export interface CohortExportInput {
  readonly cohort: CohortRecordV1;
  readonly participants: readonly CohortParticipantV1[];
  readonly meetings: readonly CohortMeetingV1[];
  readonly spaceRequests: readonly CohortSpaceRequestV1[];
  readonly grants: readonly CohortGrantV1[];
  readonly invitations: readonly CohortInvitationV1[];
  readonly actorSubjectId: string;
  readonly actorRole: CohortGrantRole;
  readonly exportedAt?: string;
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
 * Build a portable export from an already-authorized read. A convener may
 * export the aggregate; a facilitator receives operational records only; a
 * participant receives their own participant/request records and meetings.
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

  const spaceRequests =
    input.actorRole === "convener"
      ? [...input.spaceRequests]
      : input.spaceRequests.filter(
          (request) => request.createdBySubjectId === input.actorSubjectId,
        );

  const exportRecord = cohortExportSchema.parse({
    schemaVersion: 1,
    exportVersion: "1.0.0",
    resourceType: "cohort",
    cohortId: input.cohort.id,
    exportedAt: input.exportedAt ?? new Date().toISOString(),
    exportedBySubjectId: input.actorSubjectId,
    exportedRole: input.actorRole,
    data: {
      cohort: input.cohort,
      participants,
      meetings: [...input.meetings],
      spaceRequests,
      grants: input.actorRole === "convener" ? [...input.grants] : [],
      invitations: input.actorRole === "convener" ? [...input.invitations] : [],
    },
  });
  return freezeDeep(exportRecord);
}

export const exportCohort = buildCohortExport;

/**
 * Parse a serialized export before import. The strict contract rejects extra
 * fields, raw tokens in the wrong shape, unknown versions, and malformed
 * child records before any persistence operation is attempted.
 */
// oxlint-disable-next-line anti-slop/no-unknown-parameters -- This importer validates serialized data before persistence.
export function parseCohortExport(value: unknown): CohortExportV1 {
  return cohortExportSchema.parse(value);
}

/** Return a JSON-safe export without adding private fields or credentials. */
export function serializeCohortExport(
  input: CohortExportInput | CohortExportV1,
): string {
  const exportRecord =
    "data" in input
      ? cohortExportSchema.parse(input)
      : buildCohortExport(input);
  return JSON.stringify(exportRecord);
}
