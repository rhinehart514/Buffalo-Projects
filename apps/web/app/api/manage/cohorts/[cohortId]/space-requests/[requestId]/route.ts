import { z } from "zod";

import {
  createCohortSpaceRequests,
  dataResponse,
  getCohortRepository,
  mapCohortError,
  privateSpaceQueueView,
  requestIdFrom,
  unauthorizedResponse,
} from "../../../_shared";

import { cancelSpaceRequest } from "@/cohorts/capabilities";
import { readJsonRecord } from "@/lib/http/body";
import { verifyNetworkSubject as authenticateCohortSubject } from "@/lib/http/networkAuth";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

interface Params {
  params: Promise<{ cohortId: string; requestId: string }>;
}

/** Cancel a Cohort's own pending Space request. */
export async function DELETE(
  request: Request,
  { params }: Params,
): Promise<Response> {
  const subject = await authenticateCohortSubject(request);
  if (!subject) {
    return unauthorizedResponse();
  }
  const { cohortId, requestId } = await params;

  try {
    const body = await readJsonRecord(request);
    const repository = getCohortRepository();
    const spaceRequest = await cancelSpaceRequest(
      {
        repository,
        spaceRequests: createCohortSpaceRequests(),
        subjectId: subject.uid,
        requestId: requestIdFrom(body),
      },
      cohortId,
      requestId,
      {
        spaceId: z.string().trim().min(1).max(200).parse(body["spaceId"]),
        expectedUpdatedAt: z
          .string()
          .datetime()
          .parse(body["expectedUpdatedAt"]),
      },
    );
    return dataResponse(privateSpaceQueueView(spaceRequest));
  } catch (error) {
    return mapCohortError(error);
  }
}
