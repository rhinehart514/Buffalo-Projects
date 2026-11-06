import {
  dataResponse,
  getCohortRepository,
  hasVerifiedEmail,
  mapCohortError,
  requestIdFrom,
  unauthorizedResponse,
  unverifiedEmailResponse,
} from "./_shared";

import { createCohort } from "@/cohorts/capabilities";
import {
  cohortCreateCommandSchema,
  type CohortGrantRole,
  type CohortRecordV1,
} from "@/cohorts/contracts";
import { invalidateCohortProjection } from "@/cohorts/invalidation";
import { hasExactCohortScopes, isGrantActive } from "@/cohorts/policy";
import { nextScheduledMeeting } from "@/cohorts/repository";
import { readJsonRecord } from "@/lib/http/body";
import { verifyNetworkSubject as authenticateCohortSubject } from "@/lib/http/networkAuth";
import { enforce } from "@/lib/http/rateLimit";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

/**
 * List only Cohorts for which the authenticated subject has an active grant.
 * There is no "all Cohorts" management response, which keeps this endpoint
 * from becoming an enumeration oracle.
 */
export async function GET(request: Request): Promise<Response> {
  const subject = await authenticateCohortSubject(request);
  if (!subject) {
    return unauthorizedResponse();
  }

  try {
    const repository = getCohortRepository();
    const cohorts = repository.listCohortsForSubject
      ? await repository.listCohortsForSubject(subject.uid)
      : await repository.listCohorts();
    const now = new Date();
    const visible = (
      await Promise.all(
        cohorts.map(async (cohort) => {
          const grants = await repository.listGrants(cohort.id);
          const grant = grants.find(
            (candidate) =>
              candidate.subjectId === subject.uid &&
              isGrantActive(candidate, now) &&
              hasExactCohortScopes(candidate),
          );
          if (!grant) {
            return null;
          }
          return {
            cohort: {
              ...cohort,
              nextMeeting: nextScheduledMeeting(
                await repository.listMeetings(cohort.id),
                now.toISOString(),
              ),
            },
            role: grant.role,
          };
        }),
      )
    ).filter(
      (value): value is { cohort: CohortRecordV1; role: CohortGrantRole } =>
        value !== null,
    );
    return dataResponse(visible);
  } catch (error) {
    return mapCohortError(error);
  }
}

/** Create a private forming Cohort without creating a Builder profile. */
export async function POST(request: Request): Promise<Response> {
  const subject = await authenticateCohortSubject(request);
  if (!subject) {
    return unauthorizedResponse();
  }
  if (!hasVerifiedEmail(subject)) {
    return unverifiedEmailResponse("creating a cohort");
  }
  // Burst limit, then a daily creation budget: forming a cohort is rare.
  const limited =
    (await enforce("api.write", subject.uid)) ??
    (await enforce("api.cohort-create", subject.uid));
  if (limited) {
    return limited;
  }

  try {
    const body = await readJsonRecord(request);
    const input = cohortCreateCommandSchema.parse({
      schemaVersion: body["schemaVersion"],
      name: body["name"],
      // A management client cannot publish, attach an Organization, or choose
      // a public identifier while creating a Cohort. Those are later,
      // separately authorized transitions.
      slug: null,
      visibility: "private",
      convenerOrganizationId: null,
      purpose: body["purpose"],
      cadence: body["cadence"],
    });
    const repository = getCohortRepository();
    const cohort = await createCohort(
      { repository, subjectId: subject.uid },
      {
        ...input,
        requestId: requestIdFrom(body),
      },
    );
    invalidateCohortProjection(cohort.id, cohort.slug);
    return dataResponse(cohort, 201);
  } catch (error) {
    return mapCohortError(error);
  }
}
