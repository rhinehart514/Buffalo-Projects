import type {
  CohortGrantRole,
  CohortGrantV1,
  CohortInvitationV1,
  CohortLifecycle,
  CohortParticipantRole,
  CohortParticipantStatus,
  CohortParticipantV1,
  CohortRecordV1,
  CohortSpaceRequestState,
  CohortSpaceRequestV1,
} from "./contracts";

export type CohortOperation =
  | "read-private"
  | "read-roster"
  | "manage-participants"
  | "manage-invitations"
  | "manage-meetings"
  | "request-space"
  | "cancel-space-request"
  | "close"
  | "manage-own-participation"
  | "leave"
  | "export-full"
  | "export-own";

const ROLE_OPERATIONS: Readonly<
  Record<CohortParticipantRole, readonly CohortOperation[]>
> = {
  convener: [
    "read-private",
    "read-roster",
    "manage-participants",
    "manage-invitations",
    "manage-meetings",
    "request-space",
    "cancel-space-request",
    "close",
    "export-full",
    "manage-own-participation",
    "leave",
    "export-own",
  ],
  facilitator: [
    "read-private",
    "read-roster",
    "manage-meetings",
    "manage-own-participation",
    "leave",
    "export-own",
  ],
  participant: [
    "read-private",
    "manage-own-participation",
    "leave",
    "export-own",
  ],
};

export type CohortPolicyErrorCode =
  | "invalid-transition"
  | "insufficient-participants"
  | "invalid-participant-state"
  | "invalid-invitation"
  | "invalid-space-request-transition"
  | "grant-inactive"
  | "operation-not-permitted"
  | "public-summary-unavailable";

export class CohortPolicyError extends Error {
  readonly code: CohortPolicyErrorCode;

  constructor(code: CohortPolicyErrorCode, message: string) {
    super(message);
    this.name = "CohortPolicyError";
    this.code = code;
  }
}

const LIFECYCLE_TRANSITIONS: Readonly<
  Record<CohortLifecycle, readonly CohortLifecycle[]>
> = {
  forming: ["forming", "active", "paused", "closed"],
  active: ["active", "paused", "closed"],
  paused: ["paused", "active", "closed"],
  closed: ["closed"],
};

const SPACE_REQUEST_TRANSITIONS: Readonly<
  Record<CohortSpaceRequestState, readonly CohortSpaceRequestState[]>
> = {
  pending: ["pending", "accepted", "declined", "expired", "cancelled"],
  accepted: ["accepted", "cancelled"],
  declined: ["declined"],
  expired: ["expired"],
  cancelled: ["cancelled"],
};

/** Same-state writes are allowed for idempotent retries. Closed is terminal. */
export function canTransitionCohortLifecycle(
  from: CohortLifecycle,
  to: CohortLifecycle,
): boolean {
  return LIFECYCLE_TRANSITIONS[from].includes(to);
}

export function assertCohortLifecycleTransition(
  from: CohortLifecycle,
  to: CohortLifecycle,
): void {
  if (!canTransitionCohortLifecycle(from, to)) {
    throw new CohortPolicyError(
      "invalid-transition",
      `Cohort lifecycle cannot transition from ${from} to ${to}`,
    );
  }
}

export function canTransitionSpaceRequest(
  from: CohortSpaceRequestState,
  to: CohortSpaceRequestState,
): boolean {
  return SPACE_REQUEST_TRANSITIONS[from].includes(to);
}

export function assertSpaceRequestTransition(
  from: CohortSpaceRequestState,
  to: CohortSpaceRequestState,
): void {
  if (!canTransitionSpaceRequest(from, to)) {
    throw new CohortPolicyError(
      "invalid-space-request-transition",
      `Space request cannot transition from ${from} to ${to}`,
    );
  }
}

export function canRolePerform(
  role: CohortGrantRole,
  operation: CohortOperation,
): boolean {
  return ROLE_OPERATIONS[role].includes(operation);
}

/** Persist the same authority the role grants so scope cannot overstate access. */
export function cohortScopesForRole(
  role: CohortGrantRole,
): readonly CohortOperation[] {
  return [...ROLE_OPERATIONS[role]];
}

export function hasExactCohortScopes(
  grant: Pick<CohortGrantV1, "role" | "scope">,
): boolean {
  const expected = cohortScopesForRole(grant.role);
  return (
    grant.scope.length === expected.length &&
    expected.every((scope) => grant.scope.includes(scope))
  );
}

export function assertRoleCanPerform(
  role: CohortGrantRole,
  operation: CohortOperation,
): void {
  if (!canRolePerform(role, operation)) {
    throw new CohortPolicyError(
      "operation-not-permitted",
      `${role} cannot perform ${operation} on a Cohort`,
    );
  }
}

export function isParticipantActive(
  participant: Pick<CohortParticipantV1, "status">,
): boolean {
  return participant.status === "active";
}

/**
 * A Cohort becomes active only after a named convener and another person have
 * both deliberately continued. An interest form or inferred attendance does
 * not satisfy this policy.
 */
export function hasIntentionalContinuation(
  participants: readonly Pick<
    CohortParticipantV1,
    "role" | "status" | "subjectId"
  >[],
): boolean {
  const active = participants.filter(isParticipantActive);
  const hasConvener = active.some(
    (participant) => participant.role === "convener",
  );
  const hasAnotherPerson = active.some(
    (participant) => participant.role !== "convener" && participant.subjectId,
  );
  return hasConvener && hasAnotherPerson;
}

export function canActivateCohort(
  cohort: Pick<CohortRecordV1, "lifecycle">,
  participants: readonly Pick<
    CohortParticipantV1,
    "role" | "status" | "subjectId"
  >[],
): boolean {
  return (
    cohort.lifecycle === "forming" && hasIntentionalContinuation(participants)
  );
}

export function assertCanActivateCohort(
  cohort: Pick<CohortRecordV1, "lifecycle">,
  participants: readonly Pick<
    CohortParticipantV1,
    "role" | "status" | "subjectId"
  >[],
): void {
  if (!canActivateCohort(cohort, participants)) {
    throw new CohortPolicyError(
      "insufficient-participants",
      "A Cohort needs an active convener and one other person who explicitly agreed to continue",
    );
  }
}

export function canParticipantTransition(
  from: CohortParticipantStatus,
  to: CohortParticipantStatus,
): boolean {
  if (from === to) {
    return true;
  }
  if (from === "invited") {
    return to === "active" || to === "removed";
  }
  if (from === "active") {
    return to === "left" || to === "removed";
  }
  return false;
}

export function assertParticipantTransition(
  from: CohortParticipantStatus,
  to: CohortParticipantStatus,
): void {
  if (!canParticipantTransition(from, to)) {
    throw new CohortPolicyError(
      "invalid-participant-state",
      `Participant cannot transition from ${from} to ${to}`,
    );
  }
}

export function isGrantActive(
  grant: Pick<CohortGrantV1, "status" | "effectiveAt" | "expiresAt">,
  now = new Date(),
): boolean {
  if (grant.status !== "active") {
    return false;
  }
  const nowMs = now.getTime();
  const effectiveMs = Date.parse(grant.effectiveAt);
  if (!Number.isFinite(effectiveMs) || nowMs < effectiveMs) {
    return false;
  }
  return grant.expiresAt === null || nowMs < Date.parse(grant.expiresAt);
}

export function assertGrantActive(
  grant: Pick<CohortGrantV1, "status" | "effectiveAt" | "expiresAt"> | null,
  now = new Date(),
): asserts grant is Pick<
  CohortGrantV1,
  "status" | "effectiveAt" | "expiresAt"
> {
  if (!grant || !isGrantActive(grant, now)) {
    throw new CohortPolicyError(
      "grant-inactive",
      "The Cohort grant is missing, expired, or revoked",
    );
  }
}

export function normalizeInvitationAddress(address: string): string {
  return address.trim().toLowerCase();
}

export function canAcceptInvitation(
  invitation: Pick<
    CohortInvitationV1,
    "status" | "expiresAt" | "invitedAddress" | "tokenHash"
  >,
  input: { tokenHash: string; address?: string | null },
  now = new Date(),
): boolean {
  if (invitation.status !== "pending") {
    return false;
  }
  if (Date.parse(invitation.expiresAt) <= now.getTime()) {
    return false;
  }
  if (invitation.tokenHash !== input.tokenHash) {
    return false;
  }
  if (input.address === undefined || input.address === null) {
    return true;
  }
  return (
    normalizeInvitationAddress(invitation.invitedAddress) ===
    normalizeInvitationAddress(input.address)
  );
}

export function assertCanAcceptInvitation(
  invitation: Pick<
    CohortInvitationV1,
    "status" | "expiresAt" | "invitedAddress" | "tokenHash"
  > | null,
  input: { tokenHash: string; address?: string | null },
  now = new Date(),
): void {
  if (!invitation || !canAcceptInvitation(invitation, input, now)) {
    throw new CohortPolicyError(
      "invalid-invitation",
      "This Cohort invitation is unavailable or no longer valid",
    );
  }
}

/** Public summaries never expose closed or private Cohorts. */
export function isPublicCohortSummary(
  cohort: Pick<CohortRecordV1, "visibility" | "lifecycle">,
): boolean {
  return (
    cohort.visibility === "public-summary" && cohort.lifecycle !== "closed"
  );
}

export function assertPublicCohortSummary(
  cohort: Pick<CohortRecordV1, "visibility" | "lifecycle"> | null,
): void {
  if (!cohort || !isPublicCohortSummary(cohort)) {
    throw new CohortPolicyError(
      "public-summary-unavailable",
      "This Cohort has no public summary",
    );
  }
}

export function isRequestExpired(
  request: Pick<CohortSpaceRequestV1, "state" | "expiresAt">,
  now = new Date(),
): boolean {
  return (
    request.state === "pending" &&
    request.expiresAt !== null &&
    Date.parse(request.expiresAt) <= now.getTime()
  );
}

export function publicSpaceRequestFields(
  request: CohortSpaceRequestV1,
): Pick<
  CohortSpaceRequestV1,
  | "id"
  | "cohortId"
  | "spaceId"
  | "requestedWindow"
  | "approximateGroupSize"
  | "requiredAccessOrEquipment"
  | "purposeSummary"
  | "state"
  | "operatorResponse"
  | "expiresAt"
> {
  // Deliberately omit contact, creator subject, and revision/audit metadata.
  return {
    id: request.id,
    cohortId: request.cohortId,
    spaceId: request.spaceId,
    requestedWindow: request.requestedWindow,
    approximateGroupSize: request.approximateGroupSize,
    requiredAccessOrEquipment: request.requiredAccessOrEquipment,
    purposeSummary: request.purposeSummary,
    state: request.state,
    operatorResponse: request.operatorResponse
      ? {
          respondedAt: request.operatorResponse.respondedAt,
          // An operator's subject binding is private even when conditions are
          // shared with the requesting Cohort.
          respondedBySubjectId: "redacted",
          message: request.operatorResponse.message,
          conditions: request.operatorResponse.conditions,
        }
      : null,
    expiresAt: request.expiresAt,
  };
}
