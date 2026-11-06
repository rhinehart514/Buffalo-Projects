import {
  dataResponse,
  expectedRevisionFrom,
  getCohortRepository,
  mapCohortError,
  requestIdFrom,
  unauthorizedResponse,
} from "../../_shared";

import { leaveCohort } from "@/cohorts/capabilities";
import { invalidateCohortProjection } from "@/cohorts/invalidation";
import { readJsonRecord } from "@/lib/http/body";
import { verifyNetworkSubject as authenticateCohortSubject } from "@/lib/http/networkAuth";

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
