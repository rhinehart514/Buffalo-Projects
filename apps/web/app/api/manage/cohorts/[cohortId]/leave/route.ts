import {
  authenticateCohortSubject,
  dataResponse,
  expectedRevisionFrom,
  getCohortRepository,
  invalidateCohortProjection,
  mapCohortError,
  readJsonRecord,
  requestIdFrom,
  unauthorizedResponse,
} from "../../_shared";

import { leaveCohort } from "@/cohorts/capabilities";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

interface Params {
  params: Promise<{ cohortId: string }>;
}

/** Leave the current Cohort without requiring a Builder profile. */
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
    const participant = await leaveCohort(
      {
        repository: getCohortRepository(),
        subjectId: subject.uid,
        expectedRevision: expectedRevisionFrom(body),
        requestId: requestIdFrom(body),
      },
      cohortId,
    );
    invalidateCohortProjection(cohortId);
    return dataResponse({
      participantId: participant.id,
      status: participant.status,
      leftAt: participant.leftAt,
    });
  } catch (error) {
    return mapCohortError(error);
  }
}
