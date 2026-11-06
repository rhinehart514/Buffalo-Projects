import type { Transaction } from "firebase-admin/firestore";

import { requireCohortAuthority } from "@/cohorts/authority";
import { CohortCapabilityError } from "@/cohorts/errors";
import type { CohortOperation } from "@/cohorts/policy";
import type {
  CohortSpaceRequest,
  CreateSpaceRequest,
  SpaceRequests,
  WithdrawSpaceRequest,
} from "@/cohorts/spaceRequests";
import { adminDb } from "@/services/firebaseAdmin";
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

async function authorizesCohortRequest(
  cohortId: string,
  subjectId: string,
  operation: CohortOperation,
  transaction?: Transaction,
): Promise<boolean> {
  try {
    if (transaction) {
      await requireCohortAuthority(transaction, adminDb, cohortId, subjectId, {
        operation,
      });
    } else {
      await adminDb.runTransaction((current) =>
        requireCohortAuthority(current, adminDb, cohortId, subjectId, {
          operation,
        }),
      );
    }
    return true;
  } catch (error) {
    if (error instanceof CohortCapabilityError) {
      return false;
    }
    throw error;
  }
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
      authorizeCohortRequester: (cohortId, subjectId, transaction) =>
        authorizesCohortRequest(
          cohortId,
          subjectId,
          "request-space",
          transaction,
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
      authorizeCohortRequester: (cohortId, subjectId, transaction) =>
        authorizesCohortRequest(
          cohortId,
          subjectId,
          "read-private",
          transaction,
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
      authorizeCohortRequester: (cohortId, subjectId, transaction) =>
        authorizesCohortRequest(
          cohortId,
          subjectId,
          "cancel-space-request",
          transaction,
        ),
    },
  );
  return projectRequest(request);
}

/** The application adapter joining Cohort authority to Space persistence. */
export function createCohortSpaceRequests(): SpaceRequests {
  return { create, list, withdraw };
}
