import { z } from "zod";

import {
  getCohortRepository,
  dataResponse,
  mapCohortError,
  unauthorizedResponse,
} from "../../_shared";

import { getPrivateCohort } from "@/cohorts/capabilities";
import { invalidateCohortProjection } from "@/cohorts/invalidation";
import { sessionPublicationSchema } from "@/cohorts/sessionPublication";
import {
  publishCohortSession,
  listSessionPublications,
} from "@/cohorts/sessions";
import { readJsonBody } from "@/lib/http/body";
import { verifyNetworkSubject as authenticateCohortSubject } from "@/lib/http/networkAuth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
interface Params {
  params: Promise<{ cohortId: string }>;
}
export async function POST(request: Request, { params }: Params) {
  const subject = await authenticateCohortSubject(request);
  if (!subject) {
    return unauthorizedResponse();
  }
  try {
    await publishCohortSession(
      (await params).cohortId,
      subject.uid,
      sessionPublicationSchema.parse(await readJsonBody(request)),
    );
    invalidateCohortProjection((await params).cohortId);
    return dataResponse({ published: true });
  } catch (error) {
    return mapCohortError(error);
  }
}
export async function DELETE(request: Request, { params }: Params) {
  const subject = await authenticateCohortSubject(request);
  if (!subject) {
    return unauthorizedResponse();
  }
  try {
    const input = z
      .object({ meetingId: z.string().min(1) })
      .strict()
      .parse(await readJsonBody(request));
    await publishCohortSession((await params).cohortId, subject.uid, {
      ...input,
      withdraw: true,
    });
    invalidateCohortProjection((await params).cohortId);
    return dataResponse({ withdrawn: true });
  } catch (error) {
    return mapCohortError(error);
  }
}

export async function GET(request: Request, { params }: Params) {
  const subject = await authenticateCohortSubject(request);
  if (!subject) {
    return unauthorizedResponse();
  }
  try {
    const { cohortId } = await params;
    await getPrivateCohort(
      { repository: getCohortRepository(), subjectId: subject.uid },
      cohortId,
    );
    return dataResponse(await listSessionPublications(cohortId));
  } catch (error) {
    return mapCohortError(error);
  }
}
