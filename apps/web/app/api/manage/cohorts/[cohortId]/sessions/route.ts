import { z } from "zod";

import {
  getCohortRepository,
  invalidateCohortProjection,
  dataResponse,
  mapCohortError,
  unauthorizedResponse,
} from "../../_shared";

import { getPrivateCohort } from "@/cohorts/capabilities";
import { cohortDocument } from "@/cohorts/repository";
import {
  publishCohortSession,
  sessionPublicationSchema,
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
    const snapshot = await cohortDocument(cohortId)
      .collection("sessionPublications")
      .get();
    return dataResponse(
      snapshot.docs.map((doc) => sessionPublicationSchema.parse(doc.data())),
    );
  } catch (error) {
    return mapCohortError(error);
  }
}
