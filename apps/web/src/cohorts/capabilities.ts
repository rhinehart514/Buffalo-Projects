import { createHash, randomUUID } from "node:crypto";

import { z } from "zod";

import {
  cohortCreateCommandSchema,
  cohortIdSchema,
  cohortMeetingCreateCommandSchema,
  cohortMeetingUpdateSchema,
  type CohortMeetingUpdate,
  cohortParticipantUpdateCommandSchema,
  cohortSpaceRequestCreateCommandSchema,
  cohortUpdateCommandSchema,
  type CohortCreateCommandV1,
  type CohortGrantRole,
  type CohortInvitationV1,
  type CohortMeetingCreateCommandV1,
  type CohortMeetingV1,
  type CohortParticipantUpdateCommandV1,
  type CohortParticipantV1,
  type CohortRecordV1,
  type CohortSpaceRequestCreateCommandV1,
  type CohortUpdateCommandV1,
} from "./contracts";
import { buildCohortExport } from "./export";
import {
  isGrantActive,
  hasExactCohortScopes,
  assertRoleCanPerform,
  canRolePerform,
  normalizeInvitationAddress,
} from "./policy";
import {
  projectPrivateCohort,
  projectPublicCohortSummary,
  type CohortPrivateProjectionV1,
  type CohortPublicSummaryV1,
} from "./projections";
import {
  nextScheduledMeeting,
  type CohortInvitationAcceptanceResult,
  type CohortInvitationCreateRepositoryInput,
  type CohortMutationContext,
  type CohortRepository,
} from "./repository";
import type { CohortSpaceRequest, SpaceRequests } from "./spaceRequests";

export type CohortAccessRepository = Pick<
  CohortRepository,
  "getCohort" | "listGrants"
>;
export type CohortReadRepository = Pick<
  CohortRepository,
  "getCohort" | "listGrants" | "listParticipants" | "listMeetings"
> &
  Partial<Pick<CohortRepository, "listInvitations">>;

export interface CohortCapabilityContext<
  Repository extends CohortAccessRepository = CohortRepository,
> {
  readonly repository: Repository;
  /** An authenticated Person or approved service subject, never a Builder id. */
  readonly subjectId: string;
  readonly now?: Date | string;
}

export interface CohortCapabilityMutationContext extends CohortCapabilityContext {
  readonly expectedRevision: number;
  readonly requestId?: string | null;
  readonly reason?: string;
  readonly authorizeOrganization?: (organizationId: string) => Promise<void>;
}

export interface CohortSpaceContext extends CohortCapabilityContext<CohortAccessRepository> {
  readonly spaceRequests: SpaceRequests;
}

export interface CohortSpaceMutationContext extends CohortSpaceContext {
  readonly requestId?: string | null;
}

export type CohortAccessErrorCode =
  | "unavailable"
  | "forbidden"
  | "invalid-input"
  | "not-found"
  | "space-manager-unavailable";

export class CohortCapabilityError extends Error {
  readonly code: CohortAccessErrorCode;

  constructor(code: CohortAccessErrorCode, message: string) {
    super(message);
    this.name = "CohortCapabilityError";
    this.code = code;
  }
}

function timestampFor(context: Pick<CohortCapabilityContext, "now">): string {
  if (context.now instanceof Date) {
    return context.now.toISOString();
  }
  if (typeof context.now === "string") {
    if (!Number.isFinite(Date.parse(context.now))) {
      throw new CohortCapabilityError(
        "invalid-input",
        "Mutation timestamp is invalid",
      );
    }
    return context.now;
  }
  return new Date().toISOString();
}

function requireSubjectId(subjectId: string): string {
  const result = cohortIdSchema.safeParse(subjectId);
  if (!result.success) {
    throw new CohortCapabilityError(
      "invalid-input",
      "A valid subject is required",
    );
  }
  return result.data;
}

function mutationContext(
  context: CohortCapabilityMutationContext,
  reason: string,
): CohortMutationContext {
  return {
    actorSubjectId: requireSubjectId(context.subjectId),
    expectedRevision: context.expectedRevision,
    requestId: context.requestId,
    reason: context.reason?.trim() || reason,
    now: context.now,
  };
}

async function loadCohortOrUnavailable(
  context: CohortCapabilityContext<CohortAccessRepository>,
  cohortId: string,
): Promise<CohortRecordV1> {
  const normalizedId = cohortId.trim();
  if (!normalizedId) {
    throw new CohortCapabilityError("unavailable", "Cohort is unavailable");
  }
  const cohort = await context.repository.getCohort(normalizedId);
  if (!cohort) {
    // Missing and unauthorized resources intentionally share a response shape
    // so private Cohorts cannot be enumerated.
    throw new CohortCapabilityError("unavailable", "Cohort is unavailable");
  }
  return cohort;
}

async function grantForSubject(
  context: CohortCapabilityContext<CohortAccessRepository>,
  cohortId: string,
): Promise<{
  readonly cohort: CohortRecordV1;
  readonly role: CohortGrantRole;
}> {
  const cohort = await loadCohortOrUnavailable(context, cohortId);
  const grants = await context.repository.listGrants(cohort.id);
  const grant = grants.find(
    (candidate) =>
      candidate.subjectId === context.subjectId &&
      isGrantActive(candidate, new Date(timestampFor(context))) &&
      hasExactCohortScopes(candidate),
  );
  if (!grant) {
    throw new CohortCapabilityError("unavailable", "Cohort is unavailable");
  }
  return { cohort, role: grant.role };
}

async function authorize(
  context: CohortCapabilityContext<CohortAccessRepository>,
  cohortId: string,
  operation: Parameters<typeof assertRoleCanPerform>[1],
): Promise<CohortRecordV1> {
  const { cohort, role } = await grantForSubject(context, cohortId);
  try {
    assertRoleCanPerform(role, operation);
  } catch {
    throw new CohortCapabilityError(
      "forbidden",
      "The current subject cannot perform that Cohort operation",
    );
  }
  return cohort;
}

function hashInvitationToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function createInvitationToken(): string {
  return `ci_${randomUUID().replaceAll("-", "")}${randomUUID().replaceAll("-", "")}`;
}

export interface CreateCohortCapabilityInput extends CohortCreateCommandV1 {
  readonly requestId?: string | null;
}

/** Create a private forming Cohort with one named convener and no Builder. */
export async function createCohort(
  context: CohortCapabilityContext,
  input: CreateCohortCapabilityInput,
): Promise<CohortRecordV1> {
  const parsed = cohortCreateCommandSchema.parse({
    schemaVersion: input.schemaVersion,
    name: input.name,
    slug: null,
    visibility: "private",
    convenerOrganizationId: null,
    purpose: input.purpose,
    cadence: input.cadence,
  });
  const subjectId = requireSubjectId(context.subjectId);
  const id = `cohort-${hashInvitationToken(`${subjectId}:${input.requestId ?? randomUUID()}`).slice(0, 32)}`;
  return context.repository.createCohort(
    { ...parsed, id, convenerSubjectId: subjectId },
    {
      actorSubjectId: subjectId,
      expectedRevision: 0,
      requestId: input.requestId,
      reason: "Create Cohort",
      now: context.now,
    },
  );
}

export async function getPrivateCohort(
  context: CohortCapabilityContext<CohortReadRepository>,
  cohortId: string,
): Promise<CohortPrivateProjectionV1> {
  const { cohort, role } = await grantForSubject(context, cohortId);
  if (!canRolePerform(role, "read-private")) {
    throw new CohortCapabilityError("unavailable", "Cohort is unavailable");
  }
  const [participants, meetings] = await Promise.all([
    context.repository.listParticipants(cohort.id),
    context.repository.listMeetings(cohort.id),
  ]);
  const invitations =
    role === "convener" && context.repository.listInvitations
      ? await context.repository.listInvitations(cohort.id)
      : [];
  const visibleParticipants =
    role === "participant"
      ? participants.filter(
          (participant) => participant.subjectId === context.subjectId,
        )
      : participants;
  return projectPrivateCohort(
    {
      ...cohort,
      nextMeeting: nextScheduledMeeting(meetings, timestampFor(context)),
    },
    visibleParticipants,
    meetings,
    {
      generatedAt: timestampFor(context),
      viewerSubjectId: context.subjectId,
      invitationAddresses: new Map(
        invitations
          .filter(
            (item) => item.status === "accepted" && item.acceptedSubjectId,
          )
          .map((item) => [item.acceptedSubjectId!, item.invitedAddress]),
      ),
    },
  );
}

export async function updateCohort(
  context: CohortCapabilityMutationContext,
  cohortId: string,
  input: CohortUpdateCommandV1,
): Promise<CohortRecordV1> {
  const parsed = cohortUpdateCommandSchema.parse(input);
  const cohort = await authorize(context, cohortId, "manage-participants");
  if (
    parsed.convenerOrganizationId &&
    parsed.convenerOrganizationId !== cohort.convenerOrganizationId
  ) {
    if (!context.authorizeOrganization) {
      throw new CohortCapabilityError(
        "forbidden",
        "Organization authority is required",
      );
    }
    await context.authorizeOrganization(parsed.convenerOrganizationId);
  }
  if (parsed.lifecycle === "closed") {
    await authorize(context, cohort.id, "close");
  }
  return context.repository.updateCohort(
    cohort.id,
    parsed,
    mutationContext(context, "Update Cohort"),
  );
}

export interface InviteParticipantCapabilityInput {
  readonly schemaVersion: 1;
  readonly invitedAddress: string;
  readonly intendedRole: CohortGrantRole;
  readonly expiresAt: string;
}

const invitationInputSchema = z
  .object({
    schemaVersion: z.literal(1),
    invitedAddress: z.string().trim().min(1).max(320),
    intendedRole: z.enum(["convener", "facilitator", "participant"]),
    expiresAt: z.string().refine((value) => Number.isFinite(Date.parse(value))),
  })
  .strict();

export interface CreatedInvitation {
  readonly invitation: CohortInvitationV1;
  /** The raw bearer token is returned once and never persisted. */
  readonly token: string;
}

export async function inviteParticipant(
  context: CohortCapabilityMutationContext,
  cohortId: string,
  input: InviteParticipantCapabilityInput,
): Promise<CreatedInvitation> {
  const parsed = invitationInputSchema.parse(input);
  const cohort = await authorize(context, cohortId, "manage-invitations");
  if (Date.parse(parsed.expiresAt) <= Date.parse(timestampFor(context))) {
    throw new CohortCapabilityError(
      "invalid-input",
      "Invitation expiry must be in the future",
    );
  }
  const token = createInvitationToken();
  const invitationInput: CohortInvitationCreateRepositoryInput = {
    tokenHash: hashInvitationToken(token),
    invitedAddress: normalizeInvitationAddress(parsed.invitedAddress),
    intendedRole: parsed.intendedRole,
    expiresAt: parsed.expiresAt,
  };
  const invitation = await context.repository.createInvitation(
    cohort.id,
    invitationInput,
    mutationContext(context, "Invite Cohort participant"),
  );
  return { invitation, token };
}

export async function revokeInvitation(
  context: CohortCapabilityMutationContext,
  cohortId: string,
  invitationId: string,
): Promise<CohortInvitationV1> {
  await authorize(context, cohortId, "manage-invitations");
  return context.repository.revokeInvitation(
    cohortId,
    invitationId,
    mutationContext(context, "Revoke Cohort invitation"),
  );
}

export async function acceptInvitation(
  context: CohortCapabilityMutationContext,
  cohortId: string,
  invitationId: string,
  input: { readonly token: string; readonly address?: string | null },
): Promise<CohortInvitationAcceptanceResult> {
  const token = input.token.trim();
  if (!token) {
    throw new CohortCapabilityError(
      "invalid-input",
      "Invitation token is required",
    );
  }
  const subjectId = requireSubjectId(context.subjectId);
  return context.repository.acceptInvitation(
    cohortId,
    invitationId,
    {
      tokenHash: hashInvitationToken(token),
      address: input.address,
      subjectId,
    },
    mutationContext(context, "Accept Cohort invitation"),
  );
}

export async function updateParticipant(
  context: CohortCapabilityMutationContext,
  cohortId: string,
  participantId: string,
  input: CohortParticipantUpdateCommandV1,
): Promise<CohortParticipantV1> {
  const parsed = cohortParticipantUpdateCommandSchema.parse(input);
  const cohort = await authorize(context, cohortId, "read-private");
  const participant = await context.repository.getParticipant(
    cohort.id,
    participantId,
  );
  if (!participant) {
    throw new CohortCapabilityError(
      "unavailable",
      "Participant is unavailable",
    );
  }
  if (participant.subjectId === context.subjectId) {
    if (parsed.role !== undefined || parsed.status !== undefined) {
      throw new CohortCapabilityError(
        "forbidden",
        "Participants can control their visibility and notifications only",
      );
    }
    await authorize(context, cohort.id, "manage-own-participation");
  } else {
    await authorize(context, cohort.id, "manage-participants");
  }
  return context.repository.updateParticipant(
    cohort.id,
    participantId,
    parsed,
    mutationContext(context, "Update Cohort participant"),
  );
}

export async function leaveCohort(
  context: CohortCapabilityMutationContext,
  cohortId: string,
): Promise<CohortParticipantV1> {
  const cohort = await authorize(context, cohortId, "leave");
  const participant = await context.repository.getParticipantForSubject(
    cohort.id,
    context.subjectId,
  );
  if (!participant) {
    throw new CohortCapabilityError(
      "unavailable",
      "Participant is unavailable",
    );
  }
  return context.repository.leaveParticipant(
    cohort.id,
    participant.id,
    mutationContext(context, "Leave Cohort"),
  );
}

export async function closeCohort(
  context: CohortCapabilityMutationContext,
  cohortId: string,
): Promise<CohortRecordV1> {
  const cohort = await authorize(context, cohortId, "close");
  return context.repository.updateCohort(
    cohort.id,
    {
      schemaVersion: 1,
      expectedRevision: context.expectedRevision,
      lifecycle: "closed",
    },
    mutationContext(context, "Close Cohort"),
  );
}

export async function updateMeeting(
  context: CohortCapabilityMutationContext,
  cohortId: string,
  meetingId: string,
  input: CohortMeetingUpdate,
) {
  const cohort = await authorize(context, cohortId, "manage-meetings");
  if (!context.repository.updateMeeting) {
    throw new CohortCapabilityError(
      "unavailable",
      "Session editing is unavailable",
    );
  }
  return context.repository.updateMeeting(
    cohort.id,
    meetingId,
    cohortMeetingUpdateSchema.parse(input),
    mutationContext(context, "Update session"),
  );
}

export async function createMeeting(
  context: CohortCapabilityMutationContext,
  cohortId: string,
  input: CohortMeetingCreateCommandV1,
): Promise<CohortMeetingV1> {
  const parsed = cohortMeetingCreateCommandSchema.parse(input);
  const cohort = await authorize(context, cohortId, "manage-meetings");
  return context.repository.createMeeting(
    cohort.id,
    parsed,
    mutationContext(context, "Create Cohort meeting"),
  );
}

export async function updateMeetingStatus(
  context: CohortCapabilityMutationContext,
  cohortId: string,
  meetingId: string,
  status: CohortMeetingV1["status"],
): Promise<CohortMeetingV1> {
  const cohort = await authorize(context, cohortId, "manage-meetings");
  return context.repository.updateMeetingStatus(
    cohort.id,
    meetingId,
    status,
    mutationContext(context, "Update Cohort meeting"),
  );
}

export async function requestSpace(
  context: CohortSpaceMutationContext,
  cohortId: string,
  input: CohortSpaceRequestCreateCommandV1,
): Promise<CohortSpaceRequest> {
  const parsed = cohortSpaceRequestCreateCommandSchema.parse(input);
  const cohort = await authorize(context, cohortId, "request-space");
  const sourceRef = context.requestId?.trim();
  if (!sourceRef) {
    throw new CohortCapabilityError(
      "invalid-input",
      "A stable request id is required for a Cohort Space request",
    );
  }
  return context.spaceRequests.create({
    cohortId: cohort.id,
    subjectId: context.subjectId,
    sourceRef,
    requestedAt: timestampFor(context),
    request: parsed,
  });
}

export async function listCohortSpaceRequests(
  context: CohortSpaceContext,
  cohortId: string,
): Promise<readonly CohortSpaceRequest[]> {
  const cohort = await authorize(context, cohortId, "read-private");
  return context.spaceRequests.list(cohort.id, context.subjectId);
}

export async function cancelSpaceRequest(
  context: CohortSpaceMutationContext,
  cohortId: string,
  requestId: string,
  input: { readonly spaceId: string; readonly expectedUpdatedAt: string },
): Promise<CohortSpaceRequest> {
  const cohort = await authorize(context, cohortId, "cancel-space-request");
  return context.spaceRequests.withdraw({
    cohortId: cohort.id,
    subjectId: context.subjectId,
    spaceId: input.spaceId,
    requestId,
    expectedUpdatedAt: input.expectedUpdatedAt,
    withdrawnAt: timestampFor(context),
  });
}

export async function getPublicCohortProjection(
  repository: CohortRepository,
  idOrSlug: string,
  options: { readonly generatedAt?: string } = {},
): Promise<CohortPublicSummaryV1 | null> {
  const identifier = idOrSlug.trim();
  const candidate = await repository.getCohort(identifier);
  const cohort =
    candidate ??
    (repository.getCohortBySlug
      ? await repository.getCohortBySlug(identifier)
      : (await repository.listCohorts()).find(
          (item) => item.slug === identifier,
        )) ??
    null;
  if (!cohort || !projectPublicCohortSummary(cohort, options)) {
    return null;
  }
  const meetings = await repository.listMeetings(cohort.id);
  return projectPublicCohortSummary(
    {
      ...cohort,
      nextMeeting: nextScheduledMeeting(
        meetings,
        options.generatedAt ?? new Date().toISOString(),
      ),
    },
    options,
  );
}

export async function listPublicCohortProjections(
  repository: CohortRepository,
  options: { readonly generatedAt?: string } = {},
): Promise<readonly CohortPublicSummaryV1[]> {
  const cohorts = await repository.listCohorts();
  const projections = await Promise.all(
    cohorts.map(async (cohort) => {
      if (!projectPublicCohortSummary(cohort, options)) {
        return null;
      }
      const meetings = await repository.listMeetings(cohort.id);
      return projectPublicCohortSummary(
        {
          ...cohort,
          nextMeeting: nextScheduledMeeting(
            meetings,
            options.generatedAt ?? new Date().toISOString(),
          ),
        },
        options,
      );
    }),
  );
  return projections.filter(
    (item): item is CohortPublicSummaryV1 => item !== null,
  );
}

export async function exportCohortForSubject(
  context: CohortCapabilityContext,
  cohortId: string,
) {
  const cohort = await authorize(context, cohortId, "export-own");
  const grants = await context.repository.listGrants(cohort.id);
  const grant = grants.find(
    (candidate) =>
      candidate.subjectId === context.subjectId &&
      isGrantActive(candidate, new Date(timestampFor(context))),
  );
  if (!grant || !canRolePerform(grant.role, "export-own")) {
    throw new CohortCapabilityError("unavailable", "Cohort is unavailable");
  }
  const [participants, meetings, invitations] = await Promise.all([
    context.repository.listParticipants(cohort.id),
    context.repository.listMeetings(cohort.id),
    context.repository.listInvitations(cohort.id),
  ]);
  return buildCohortExport({
    cohort,
    participants,
    meetings,
    grants,
    invitations,
    actorSubjectId: context.subjectId,
    actorRole: grant.role,
    exportedAt: timestampFor(context),
  });
}
