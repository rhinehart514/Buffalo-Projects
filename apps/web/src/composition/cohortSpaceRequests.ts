import type {
  CohortSpaceRequest,
  CreateSpaceRequest,
  SpaceRequests,
  WithdrawSpaceRequest,
} from "@/cohorts/spaceRequests";
import {
  listSpaceUseRequestsForCohort,
  requestSpaceUseFromCohort,
  withdrawSpaceUseRequestForCohort,
} from "@/spaces/capabilities";
import type { SpaceUseRequestV1 } from "@/spaces/contracts";

function projectRequest(request: SpaceUseRequestV1): CohortSpaceRequest {
  return {
    id: request.id,
    spaceId: request.spaceId,
    requestedStartsAt: request.requestedStartsAt,
    requestedEndsAt: request.requestedEndsAt,
    approximateGroupSize: request.approximateGroupSize,
    purposeSummary: request.purposeSummary,
    accessNeeds: request.accessNeeds,
    equipmentNeeds: request.equipmentNeeds,
    status: request.status,
    updatedAt: request.updatedAt,
    expiresAt: request.expiresAt,
    operatorResponse: request.operatorResponse,
    conditions: request.conditions,
  };
}

function authorizesExactRequest(
  cohortId: string,
  subjectId: string,
  expectedCohortId: string,
  expectedSubjectId: string,
): Promise<boolean> {
  return Promise.resolve(
    cohortId === expectedCohortId && subjectId === expectedSubjectId,
  );
}

async function create(input: CreateSpaceRequest) {
  const request = await requestSpaceUseFromCohort(
    {
      ...input.request,
      sourceRef: input.sourceRef,
      cohortId: input.cohortId,
    },
    {
      subjectId: input.subjectId,
      actor: {
        kind: "person",
        id: input.subjectId,
        label: "Cohort convener",
      },
      now: input.requestedAt,
    },
    {
      authorizeCohortRequester: (cohortId, subjectId) =>
        authorizesExactRequest(
          cohortId,
          subjectId,
          input.cohortId,
          input.subjectId,
        ),
    },
  );
  return projectRequest(request);
}

async function list(cohortId: string, subjectId: string) {
  const requests = await listSpaceUseRequestsForCohort(
    cohortId,
    { subjectId },
    {
      authorizeCohortRequester: (candidateCohortId, candidateSubjectId) =>
        authorizesExactRequest(
          candidateCohortId,
          candidateSubjectId,
          cohortId,
          subjectId,
        ),
    },
  );
  return requests.map(projectRequest);
}

async function withdraw(input: WithdrawSpaceRequest) {
  const request = await withdrawSpaceUseRequestForCohort(
    input.spaceId,
    input.requestId,
    input.cohortId,
    input.expectedUpdatedAt,
    { subjectId: input.subjectId, now: input.withdrawnAt },
    {
      authorizeCohortRequester: (cohortId, subjectId) =>
        authorizesExactRequest(
          cohortId,
          subjectId,
          input.cohortId,
          input.subjectId,
        ),
    },
  );
  return projectRequest(request);
}

/** The application adapter joining Cohort authority to Space persistence. */
export function createCohortSpaceRequests(): SpaceRequests {
  return { create, list, withdraw };
}
