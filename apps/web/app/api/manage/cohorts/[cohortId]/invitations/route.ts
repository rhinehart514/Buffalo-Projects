import {
  dataResponse,
  expectedRevisionFrom,
  getCohortRepository,
  mapCohortError,
  privateUnavailableResponse,
  redactInvitation,
  requestIdFrom,
  unauthorizedResponse,
} from "../../_shared";

import { inviteParticipant } from "@/cohorts/capabilities";
import { invalidateCohortProjection } from "@/cohorts/invalidation";
import {
  canRolePerform,
  hasExactCohortScopes,
  isGrantActive,
} from "@/cohorts/policy";
import type { CohortRepository } from "@/cohorts/repository";
import { readJsonRecord } from "@/lib/http/body";
import { verifyNetworkSubject as authenticateCohortSubject } from "@/lib/http/networkAuth";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

interface Params {
  params: Promise<{ cohortId: string }>;
}

async function hasInvitationAuthority(
  repository: CohortRepository,
  cohortId: string,
  subjectId: string,
): Promise<boolean> {
  const grants = await repository.listGrants(cohortId);
  const grant = grants.find(
    (candidate) =>
      candidate.subjectId === subjectId &&
      isGrantActive(candidate) &&
      hasExactCohortScopes(candidate),
  );
  return Boolean(grant && canRolePerform(grant.role, "manage-invitations"));
}

/** List invitation status without returning token digests. */
export async function GET(
  request: Request,
  { params }: Params,
): Promise<Response> {
  const subject = await authenticateCohortSubject(request);
  if (!subject) {
    return unauthorizedResponse();
  }
  const { cohortId } = await params;

  try {
    const repository = getCohortRepository();
    if (!(await hasInvitationAuthority(repository, cohortId, subject.uid))) {
      return privateUnavailableResponse();
    }
    const invitations = await repository.listInvitations(cohortId);
    return dataResponse(invitations.map(redactInvitation));
  } catch (error) {
    return mapCohortError(error);
  }
}

/** Issue an expiring invitation. The raw token is returned exactly once. */
export async function POST(
  request: Request,
  { params }: Params,
): Promise<Response> {
  const subject = await authenticateCohortSubject(request);
  if (!subject) {
    return unauthorizedResponse();
  }
  const { cohortId } = await params;

  try {
    const body = await readJsonRecord(request);
    const expectedRevision = expectedRevisionFrom(body);
    const repository = getCohortRepository();
    const created = await inviteParticipant(
      {
        repository,
        subjectId: subject.uid,
        expectedRevision,
        requestId: requestIdFrom(body),
      },
      cohortId,
      {
        schemaVersion: 1,
        invitedAddress: body["invitedAddress"] as string,
        intendedRole: body["intendedRole"] as
          | "convener"
          | "facilitator"
          | "participant",
        expiresAt: body["expiresAt"] as string,
      },
    );
    invalidateCohortProjection(cohortId);
    return dataResponse(
      {
        invitation: redactInvitation(created.invitation),
        token: created.token,
      },
      201,
    );
  } catch (error) {
    return mapCohortError(error);
  }
}
