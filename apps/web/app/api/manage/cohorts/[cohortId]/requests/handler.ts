import { createHash } from "node:crypto";

import type { Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import {
  dataResponse,
  getCohortRepository,
  mapCohortError,
  unauthorizedResponse,
} from "../../_shared";

import {
  CohortCapabilityError,
  getPrivateCohort,
} from "@/cohorts/capabilities";
import { cohortGrantSchema, cohortRecordSchema } from "@/cohorts/contracts";
import {
  isPublicCohortSummary,
  hasExactCohortScopes,
  isGrantActive,
} from "@/cohorts/policy";
import type { CohortRepository } from "@/cohorts/repository";
import { cohortDocument } from "@/cohorts/repository";
import { readJsonBody } from "@/lib/http/body";
import { verifyNetworkSubject as authenticateCohortSubject } from "@/lib/http/networkAuth";
import { jsonResponse } from "@/lib/http/response";
import { adminDb } from "@/services/firebaseAdmin";

interface Params {
  params: Promise<{ cohortId: string }>;
}
const inputSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    question: z.string().trim().min(1).max(2000),
  })
  .strict();
const requestSchema = inputSchema.extend({
  email: z.string().email(),
  updatedAt: z.string().datetime(),
});
function requestId(uid: string) {
  return createHash("sha256").update(uid).digest("hex");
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
      const input = inputSchema.parse(await readJsonBody(request));
      const { cohortId } = await params;
      await db.runTransaction(async (transaction) => {
        const ref = cohortDocument(cohortId, db);
        const snapshot = await transaction.get(ref);
        if (
          !snapshot.exists ||
          !isPublicCohortSummary(cohortRecordSchema.parse(snapshot.data()))
        ) {
          throw new CohortCapabilityError(
            "unavailable",
            "Cohort is unavailable",
          );
        }
        transaction.set(
          ref.collection("joinRequests").doc(requestId(subject.uid)),
          {
            ...input,
            email: subject.email,
            updatedAt: new Date().toISOString(),
          },
        );
      });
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
      await cohortDocument((await params).cohortId, db)
        .collection("joinRequests")
        .doc(requestId(subject.uid))
        .delete();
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
      if (new URL(request.url).searchParams.get("mine") === "1") {
        const own = await cohortDocument(cohortId, db)
          .collection("joinRequests")
          .doc(requestId(subject.uid))
          .get();
        return dataResponse(
          own.exists ? requestSchema.parse(own.data()) : null,
        );
      }
      await getPrivateCohort({ repository, subjectId: subject.uid }, cohortId);
      const result = await db.runTransaction(async (transaction) => {
        const ref = cohortDocument(cohortId, db);
        const grants = await transaction.get(ref.collection("grants"));
        if (
          !grants.docs.some((doc) => {
            const grant = cohortGrantSchema.parse(doc.data());
            return (
              grant.resourceId === cohortId &&
              grant.subjectId === subject.uid &&
              grant.role === "convener" &&
              isGrantActive(grant) &&
              hasExactCohortScopes(grant)
            );
          })
        ) {
          throw new CohortCapabilityError(
            "unavailable",
            "Requests are unavailable",
          );
        }
        const snapshot = await transaction.get(
          ref
            .collection("joinRequests")
            .orderBy("updatedAt", "desc")
            .limit(100),
        );
        return snapshot.docs.map((doc) => ({
          id: doc.id,
          ...requestSchema.parse(doc.data()),
        }));
      });
      return dataResponse(result);
    } catch (error) {
      return mapCohortError(error);
    }
  }

  return { GET, POST, DELETE };
}
