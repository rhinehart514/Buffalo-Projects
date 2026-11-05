import {
  dataResponse,
  getCohortRepository,
  mapCohortError,
  privateUnavailableResponse,
  unauthorizedResponse,
} from "../../_shared";

import { getPrivateCohort } from "@/cohorts/capabilities";
import {
  canRolePerform,
  hasExactCohortScopes,
  isGrantActive,
} from "@/cohorts/policy";
import type { CohortRepository } from "@/cohorts/repository";
import { verifyNetworkSubject as authenticateCohortSubject } from "@/lib/http/networkAuth";
import { jsonResponse } from "@/lib/http/response";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

interface Params {
  params: Promise<{ cohortId: string }>;
}

async function canReadRoster(
  repository: CohortRepository,
  cohortId: string,
  subjectId: string,
): Promise<boolean> {
  const grants = await repository.listGrants(cohortId);
  const grant = grants.find(
    (candidate) =>
      candidate.subjectId === subjectId &&
      isGrantActive(candidate) &&
      hasExactCohortScopes(candidate),
  );
  return Boolean(grant && canRolePerform(grant.role, "read-roster"));
}

/** Roster reads are limited to convener/facilitator grants. */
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
    if (!(await canReadRoster(repository, cohortId, subject.uid))) {
      return privateUnavailableResponse();
    }
    const projection = await getPrivateCohort(
      { repository, subjectId: subject.uid },
      cohortId,
    );
    return dataResponse({ participants: projection.participants });
  } catch (error) {
    return mapCohortError(error);
  }
}

/** Membership is created only by consuming an address-bound invitation. */
export async function POST(
  request: Request,
  { params }: Params,
): Promise<Response> {
  const subject = await authenticateCohortSubject(request);
  if (!subject) {
    return unauthorizedResponse();
  }
  await params;
  return jsonResponse(
    {
      error: "Cohort membership requires an accepted invitation",
    },
    { status: 405, headers: { Allow: "GET", "cache-control": "no-store" } },
  );
}
