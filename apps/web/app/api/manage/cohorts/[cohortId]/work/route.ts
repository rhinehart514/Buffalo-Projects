import {
  dataResponse,
  mapCohortError,
  unauthorizedResponse,
} from "../../_shared";

import {
  cohortWorkInputSchema,
  listCohortWork,
  shareCohortWork,
  withdrawCohortWork,
} from "@/cohorts/work";
import { readJsonBody } from "@/lib/http/body";
import { verifyNetworkSubject as authenticateCohortSubject } from "@/lib/http/networkAuth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
interface Params {
  params: Promise<{ cohortId: string }>;
}
export async function GET(request: Request, { params }: Params) {
  const subject = await authenticateCohortSubject(request);
  if (!subject) {
    return unauthorizedResponse();
  }
  try {
    return dataResponse(
      await listCohortWork((await params).cohortId, subject.uid),
    );
  } catch (error) {
    return mapCohortError(error);
  }
}
export async function POST(request: Request, { params }: Params) {
  const subject = await authenticateCohortSubject(request);
  if (!subject) {
    return unauthorizedResponse();
  }
  try {
    await shareCohortWork(
      (await params).cohortId,
      subject.uid,
      cohortWorkInputSchema.parse(await readJsonBody(request)),
    );
    return dataResponse({ saved: true }, 201);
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
    await withdrawCohortWork(
      (await params).cohortId,
      subject.uid,
      new URL(request.url).searchParams.get("id") ?? "",
    );
    return dataResponse({ withdrawn: true });
  } catch (error) {
    return mapCohortError(error);
  }
}
