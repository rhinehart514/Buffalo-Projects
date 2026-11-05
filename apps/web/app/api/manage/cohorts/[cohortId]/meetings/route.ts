import {
  dataResponse,
  expectedRevisionFrom,
  getCohortRepository,
  mapCohortError,
  privateMeetingView,
  requestIdFrom,
  unauthorizedResponse,
} from "../../_shared";

import { createMeeting, getPrivateCohort } from "@/cohorts/capabilities";
import { cohortMeetingCreateCommandSchema } from "@/cohorts/contracts";
import { invalidateCohortProjection } from "@/cohorts/invalidation";
import { readJsonRecord } from "@/lib/http/body";
import { verifyNetworkSubject as authenticateCohortSubject } from "@/lib/http/networkAuth";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

interface Params {
  params: Promise<{ cohortId: string }>;
}

/** Meeting links are returned only inside this authenticated projection. */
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
    const projection = await getPrivateCohort(
      { repository, subjectId: subject.uid },
      cohortId,
    );
    return dataResponse(projection.meetings);
  } catch (error) {
    return mapCohortError(error);
  }
}

/** Create a private virtual/physical meeting for a facilitator or convener. */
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
    const input = cohortMeetingCreateCommandSchema.parse({
      schemaVersion: body["schemaVersion"],
      title: body["title"],
      startsAt: body["startsAt"],
      endsAt: body["endsAt"],
      provider: body["provider"],
      meetingUrl: body["meetingUrl"],
      location: body["location"],
      agenda: body["agenda"],
    });
    const repository = getCohortRepository();
    const meeting = await createMeeting(
      {
        repository,
        subjectId: subject.uid,
        expectedRevision: expectedRevisionFrom(body),
        requestId: requestIdFrom(body),
      },
      cohortId,
      input,
    );
    invalidateCohortProjection(cohortId);
    return dataResponse(privateMeetingView(meeting), 201);
  } catch (error) {
    return mapCohortError(error);
  }
}
