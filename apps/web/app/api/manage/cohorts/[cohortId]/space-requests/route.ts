import {
  createCohortSpaceRequests,
  dataResponse,
  getCohortRepository,
  hasVerifiedEmail,
  mapCohortError,
  privateSpaceQueueView,
  requestIdFrom,
  unauthorizedResponse,
  unverifiedEmailResponse,
} from "../../_shared";

import { listCohortSpaceRequests, requestSpace } from "@/cohorts/capabilities";
import { cohortSpaceRequestCreateCommandSchema } from "@/cohorts/contracts";
import { readJsonRecord } from "@/lib/http/body";
import { verifyNetworkSubject as authenticateCohortSubject } from "@/lib/http/networkAuth";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

interface Params {
  params: Promise<{ cohortId: string }>;
}

/** A private request projection omits contact and operator subject identity. */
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
    const requests = await listCohortSpaceRequests(
      {
        repository: getCohortRepository(),
        spaceRequests: createCohortSpaceRequests(),
        subjectId: subject.uid,
      },
      cohortId,
    );
    return dataResponse(requests.map(privateSpaceQueueView));
  } catch (error) {
    return mapCohortError(error);
  }
}

/** Request an independently operated Space without sharing the roster. */
export async function POST(
  request: Request,
  { params }: Params,
): Promise<Response> {
  const subject = await authenticateCohortSubject(request);
  if (!subject) {
    return unauthorizedResponse();
  }
  if (!hasVerifiedEmail(subject)) {
    return unverifiedEmailResponse("requesting a space");
  }
  const { cohortId } = await params;

  try {
    const body = await readJsonRecord(request);
    const input = cohortSpaceRequestCreateCommandSchema.parse({
      schemaVersion: body["schemaVersion"],
      spaceId: body["spaceId"],
      requestedWindow: body["requestedWindow"],
      approximateGroupSize: body["approximateGroupSize"],
      requiredAccessOrEquipment: body["requiredAccessOrEquipment"],
      purposeSummary: body["purposeSummary"],
      contact: body["contact"],
      expiresAt: body["expiresAt"],
    });
    const repository = getCohortRepository();
    const requestId = requestIdFrom(body);
    const spaceRequest = await requestSpace(
      {
        repository,
        spaceRequests: createCohortSpaceRequests(),
        subjectId: subject.uid,
        requestId,
      },
      cohortId,
      input,
    );
    return dataResponse(privateSpaceQueueView(spaceRequest), 201);
  } catch (error) {
    return mapCohortError(error);
  }
}
