import {
  authenticateCohortSubject,
  dataResponse,
  expectedRevisionFrom,
  getCohortRepository,
  invalidateCohortProjection,
  mapCohortError,
  privateMeetingView,
  readJsonRecord,
  requestIdFrom,
  unauthorizedResponse,
} from "../../../_shared";

import { updateMeetingStatus } from "@/cohorts/capabilities";
import { cohortMeetingStatusSchema } from "@/cohorts/contracts";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

interface Params {
  params: Promise<{ cohortId: string; meetingId: string }>;
}

/** Change meeting state without replacing its private link. */
export async function PATCH(
  request: Request,
  { params }: Params,
): Promise<Response> {
  const subject = await authenticateCohortSubject(request);
  if (!subject) {
    return unauthorizedResponse();
  }
  const { cohortId, meetingId } = await params;

  try {
    const body = await readJsonRecord(request);
    const status = cohortMeetingStatusSchema.parse(body["status"]);
    const repository = getCohortRepository();
    const meeting = await updateMeetingStatus(
      {
        repository,
        subjectId: subject.uid,
        expectedRevision: expectedRevisionFrom(body),
        requestId: requestIdFrom(body),
      },
      cohortId,
      meetingId,
      status,
    );
    invalidateCohortProjection(cohortId);
    return dataResponse(privateMeetingView(meeting));
  } catch (error) {
    return mapCohortError(error);
  }
}
