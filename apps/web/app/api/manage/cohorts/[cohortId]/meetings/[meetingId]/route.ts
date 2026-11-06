import {
  dataResponse,
  expectedRevisionFrom,
  getCohortRepository,
  mapCohortError,
  privateMeetingView,
  requestIdFrom,
  unauthorizedResponse,
} from "../../../_shared";

import { updateMeetingStatus, updateMeeting } from "@/cohorts/capabilities";
import {
  cohortMeetingStatusSchema,
  cohortMeetingUpdateSchema,
} from "@/cohorts/contracts";
import { invalidateCohortProjection } from "@/cohorts/invalidation";
import { readJsonRecord } from "@/lib/http/body";
import { verifyNetworkSubject as authenticateCohortSubject } from "@/lib/http/networkAuth";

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
    const details = Object.fromEntries(
      Object.entries(body).filter(
        ([key]) =>
          !["schemaVersion", "expectedRevision", "requestId"].includes(key),
      ),
    );
    const updates = cohortMeetingUpdateSchema.parse(details);
    const repository = getCohortRepository();
    const context = {
      repository,
      subjectId: subject.uid,
      expectedRevision: expectedRevisionFrom(body),
      requestId: requestIdFrom(body),
    };
    const meeting =
      Object.keys(updates).length === 1 && updates.status
        ? await updateMeetingStatus(
            context,
            cohortId,
            meetingId,
            cohortMeetingStatusSchema.parse(updates.status),
          )
        : await updateMeeting(
            {
              repository,
              subjectId: subject.uid,
              expectedRevision: expectedRevisionFrom(body),
              requestId: requestIdFrom(body),
            },
            cohortId,
            meetingId,
            updates,
          );
    invalidateCohortProjection(cohortId);
    return dataResponse(privateMeetingView(meeting));
  } catch (error) {
    return mapCohortError(error);
  }
}
