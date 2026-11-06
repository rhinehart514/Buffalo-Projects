import {
  dataResponse,
  expectedRevisionFrom,
  getCohortRepository,
  mapCohortError,
  redactInvitation,
  requestIdFrom,
  unauthorizedResponse,
} from "../../../_shared";

import { revokeInvitation } from "@/cohorts/capabilities";
import { invalidateCohortProjection } from "@/cohorts/invalidation";
import { readJsonRecord } from "@/lib/http/body";
import { verifyNetworkSubject as authenticateCohortSubject } from "@/lib/http/networkAuth";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

interface Params {
  params: Promise<{ cohortId: string; invitationId: string }>;
}

/** Revoke a pending invitation; the token itself is never accepted here. */
export async function DELETE(
  request: Request,
  { params }: Params,
): Promise<Response> {
  const subject = await authenticateCohortSubject(request);
  if (!subject) {
    return unauthorizedResponse();
  }
  const { cohortId, invitationId } = await params;

  try {
    const body = await readJsonRecord(request);
    const repository = getCohortRepository();
    const invitation = await revokeInvitation(
      {
        repository,
        subjectId: subject.uid,
        expectedRevision: expectedRevisionFrom(body),
        requestId: requestIdFrom(body),
      },
      cohortId,
      invitationId,
    );
    invalidateCohortProjection(cohortId);
    return dataResponse(redactInvitation(invitation));
  } catch (error) {
    return mapCohortError(error);
  }
}
