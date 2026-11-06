import { z } from "zod";

import {
  dataResponse,
  mapCohortError,
  requestIdFrom,
  unauthorizedResponse,
} from "../../../../../manage/cohorts/_shared";

import { acceptInvitation } from "@/cohorts/capabilities";
import { invalidateCohortProjection } from "@/cohorts/invalidation";
import { createFirestoreCohortRepository } from "@/cohorts/repository";
import { readJsonRecord } from "@/lib/http/body";
import { verifyNetworkSubject as authenticateCohortSubject } from "@/lib/http/networkAuth";
import { jsonResponse } from "@/lib/http/response";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

interface Params {
  params: Promise<{ cohortId: string; invitationId: string }>;
}

/**
 * Consume a private invitation with an authenticated Firebase subject. The
 * caller's Firebase email is the only address accepted; a request body cannot
 * substitute another person's address.
 */
export async function POST(
  request: Request,
  { params }: Params,
): Promise<Response> {
  const subject = await authenticateCohortSubject(request);
  if (!subject) {
    return unauthorizedResponse();
  }

  const { cohortId, invitationId } = await params;
  const repository = createFirestoreCohortRepository();
  try {
    const cohort = await repository.getCohort(cohortId);
    if (!cohort) {
      return jsonResponse(
        { error: "Cohort invitation is unavailable" },
        { status: 404 },
      );
    }
    const body = await readJsonRecord(request);
    const token = z.string().trim().min(1).max(500).parse(body["token"]);
    if (!subject.email || !subject.emailVerified) {
      return jsonResponse(
        { error: "A verified email account is required" },
        { status: 400 },
      );
    }
    const accepted = await acceptInvitation(
      {
        repository,
        subjectId: subject.uid,
        expectedRevision: cohort.revision,
        requestId: requestIdFrom(body),
      },
      cohort.id,
      invitationId,
      { token, address: subject.email },
    );
    invalidateCohortProjection(accepted.cohort.id, accepted.cohort.slug);

    // The invitation record contains its token digest and contact address.
    // Return only the durable participation receipt needed by the client.
    return dataResponse({
      cohortId: accepted.cohort.id,
      participantId: accepted.participant.id,
      role: accepted.participant.role,
      status: accepted.participant.status,
    });
  } catch (error) {
    return mapCohortError(error);
  }
}
