import {
  dataResponse,
  expectedRevisionFrom,
  getCohortRepository,
  mapCohortError,
  requestIdFrom,
  unauthorizedResponse,
} from "../../../_shared";

import { updateParticipant } from "@/cohorts/capabilities";
import { cohortParticipantUpdateCommandSchema } from "@/cohorts/contracts";
import { invalidateCohortProjection } from "@/cohorts/invalidation";
import { readJsonRecord } from "@/lib/http/body";
import { verifyNetworkSubject as authenticateCohortSubject } from "@/lib/http/networkAuth";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

interface Params {
  params: Promise<{ cohortId: string; participantId: string }>;
}

function participantUpdateInput(body: Record<string, unknown>) {
  return cohortParticipantUpdateCommandSchema.parse({
    schemaVersion: body["schemaVersion"],
    expectedRevision: body["expectedRevision"],
    ...(body["role"] === undefined ? {} : { role: body["role"] }),
    ...(body["status"] === undefined ? {} : { status: body["status"] }),
    ...(body["notificationPermission"] === undefined
      ? {}
      : { notificationPermission: body["notificationPermission"] }),
    ...(body["publicDisplay"] === undefined
      ? {}
      : { publicDisplay: body["publicDisplay"] }),
  });
}

async function update(
  request: Request,
  { params }: Params,
  forceRemoved = false,
): Promise<Response> {
  const subject = await authenticateCohortSubject(request);
  if (!subject) {
    return unauthorizedResponse();
  }
  const { cohortId, participantId } = await params;

  try {
    const body = await readJsonRecord(request);
    const input = forceRemoved
      ? {
          schemaVersion: 1 as const,
          expectedRevision: expectedRevisionFrom(body),
          status: "removed" as const,
        }
      : participantUpdateInput(body);
    const repository = getCohortRepository();
    const participant = await updateParticipant(
      {
        repository,
        subjectId: subject.uid,
        expectedRevision: input.expectedRevision,
        requestId: requestIdFrom(body),
      },
      cohortId,
      participantId,
      input,
    );
    invalidateCohortProjection(cohortId);
    return dataResponse({
      participantId: participant.id,
      role: participant.role,
      status: participant.status,
      notificationPermission: participant.notificationPermission,
      publicDisplay: participant.publicDisplay,
    });
  } catch (error) {
    return mapCohortError(error);
  }
}

export async function PATCH(
  request: Request,
  context: Params,
): Promise<Response> {
  return update(request, context);
}

/** Remove a participant through the same auditable state transition as PATCH. */
export async function DELETE(
  request: Request,
  context: Params,
): Promise<Response> {
  return update(request, context, true);
}
