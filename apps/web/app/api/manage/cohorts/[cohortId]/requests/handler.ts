import type { Firestore } from "firebase-admin/firestore";

import {
  dataResponse,
  getCohortRepository,
  mapCohortError,
  unauthorizedResponse,
} from "../../_shared";

import type { CohortRepository } from "@/cohorts/repository";
import {
  cohortRequestInputSchema,
  requestCohortPlace,
  withdrawCohortRequest,
  readCohortRequests,
} from "@/cohorts/requests";
import { readJsonBody } from "@/lib/http/body";
import { verifyNetworkSubject as authenticateCohortSubject } from "@/lib/http/networkAuth";
import { jsonResponse } from "@/lib/http/response";
import { adminDb } from "@/services/firebaseAdmin";

interface Params {
  params: Promise<{ cohortId: string }>;
}
interface Dependencies {
  authenticate: typeof authenticateCohortSubject;
  db: Firestore;
  repository: CohortRepository;
}

export function createCohortRequestHandlers({
  authenticate = authenticateCohortSubject,
  db = adminDb,
  repository = getCohortRepository(),
}: Partial<Dependencies> = {}) {
  async function POST(request: Request, { params }: Params) {
    const subject = await authenticate(request);
    if (!subject) {
      return unauthorizedResponse();
    }
    if (!subject.emailVerified || !subject.email) {
      return jsonResponse(
        { error: "Verify your email before requesting a place." },
        { status: 403 },
      );
    }
    try {
      const input = cohortRequestInputSchema.parse(await readJsonBody(request));
      const { cohortId } = await params;
      await requestCohortPlace(db, cohortId, subject.uid, subject.email, input);
      return dataResponse({ requested: true });
    } catch (error) {
      return mapCohortError(error);
    }
  }
  async function DELETE(request: Request, { params }: Params) {
    const subject = await authenticate(request);
    if (!subject) {
      return unauthorizedResponse();
    }
    try {
      await withdrawCohortRequest(db, (await params).cohortId, subject.uid);
      return dataResponse({ withdrawn: true });
    } catch (error) {
      return mapCohortError(error);
    }
  }
  async function GET(request: Request, { params }: Params) {
    const subject = await authenticate(request);
    if (!subject) {
      return unauthorizedResponse();
    }
    try {
      const { cohortId } = await params;
      const result = await readCohortRequests(
        db,
        repository,
        cohortId,
        subject.uid,
        new URL(request.url).searchParams.get("mine") === "1",
      );
      return dataResponse(result);
    } catch (error) {
      return mapCohortError(error);
    }
  }

  return { GET, POST, DELETE };
}
