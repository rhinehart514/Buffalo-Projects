import "server-only";
import { createHash } from "node:crypto";

import type { Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import { requireCohortAuthority } from "./authority";
import { getPrivateCohort } from "./capabilities";
import { cohortRecordSchema } from "./contracts";
import { CohortCapabilityError } from "./errors";
import { isPublicCohortSummary } from "./policy";
import { cohortDocument, type CohortRepository } from "./repository";

export const cohortRequestInputSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    question: z.string().trim().min(1).max(2000),
  })
  .strict();
const requestSchema = cohortRequestInputSchema.extend({
  email: z.string().email(),
  updatedAt: z.string().datetime(),
});
function requestId(uid: string) {
  return createHash("sha256").update(uid).digest("hex");
}
export async function requestCohortPlace(
  db: Firestore,
  cohortId: string,
  subjectId: string,
  email: string,
  input: z.infer<typeof cohortRequestInputSchema>,
) {
  await db.runTransaction(async (transaction) => {
    const ref = cohortDocument(cohortId, db);
    const snapshot = await transaction.get(ref);
    if (
      !snapshot.exists ||
      !isPublicCohortSummary(cohortRecordSchema.parse(snapshot.data()))
    ) {
      throw new CohortCapabilityError("unavailable", "Cohort is unavailable");
    }
    transaction.set(ref.collection("joinRequests").doc(requestId(subjectId)), {
      ...input,
      email: email,
      updatedAt: new Date().toISOString(),
    });
  });
}
export async function withdrawCohortRequest(
  db: Firestore,
  cohortId: string,
  subjectId: string,
) {
  await cohortDocument(cohortId, db)
    .collection("joinRequests")
    .doc(requestId(subjectId))
    .delete();
}
export async function readCohortRequests(
  db: Firestore,
  repository: CohortRepository,
  cohortId: string,
  subjectId: string,
  mine: boolean,
) {
  if (mine) {
    const own = await cohortDocument(cohortId, db)
      .collection("joinRequests")
      .doc(requestId(subjectId))
      .get();
    return own.exists ? requestSchema.parse(own.data()) : null;
  }
  await getPrivateCohort({ repository, subjectId: subjectId }, cohortId);
  return db.runTransaction(async (transaction) => {
    const { ref } = await requireCohortAuthority(
      transaction,
      db,
      cohortId,
      subjectId,
      { convener: true, unavailableMessage: "Requests are unavailable" },
    );
    const snapshot = await transaction.get(
      ref.collection("joinRequests").orderBy("updatedAt", "desc").limit(100),
    );
    return snapshot.docs.map((doc) => ({
      id: doc.id,
      ...requestSchema.parse(doc.data()),
    }));
  });
}
