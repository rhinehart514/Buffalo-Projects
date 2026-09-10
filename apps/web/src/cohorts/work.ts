import "server-only";

import type { Firestore, Transaction } from "firebase-admin/firestore";
import { z } from "zod";

import { CohortCapabilityError } from "./capabilities";
import {
  cohortGrantSchema,
  cohortIdSchema,
  cohortRecordSchema,
} from "./contracts";
import { hasExactCohortScopes, isGrantActive } from "./policy";
import { cohortDocument } from "./repository";

import { adminDb } from "@/services/firebaseAdmin";

const httpUrl = z
  .string()
  .url()
  .max(2048)
  .refine((url) => /^https?:\/\//u.test(url));
export const cohortWorkInputSchema = z
  .object({
    id: z.string().uuid(),
    title: z.string().trim().min(1).max(200),
    authorName: z.string().trim().min(1).max(120),
    kind: z.enum(["ask", "progress", "resource", "decision"]),
    body: z.string().trim().min(1).max(4000),
    url: httpUrl.nullable(),
    meetingId: cohortIdSchema.nullable(),
  })
  .strict();
const recordSchema = cohortWorkInputSchema.extend({
  subjectId: cohortIdSchema,
  createdAt: z.string().datetime(),
  withdrawnAt: z.string().datetime().nullable(),
});
export type CohortWorkInput = z.infer<typeof cohortWorkInputSchema>;
export type CohortWorkView = CohortWorkInput & {
  createdAt: string;
  canWithdraw: boolean;
};

/** Recheck membership inside the transaction that reads or changes shared material. */
async function authorize(
  transaction: Transaction,
  db: Firestore,
  cohortId: string,
  subjectId: string,
  writing = false,
) {
  const ref = cohortDocument(cohortIdSchema.parse(cohortId), db);
  const [parent, grants] = await Promise.all([
    transaction.get(ref),
    transaction.get(ref.collection("grants")),
  ]);
  const grant = grants.docs
    .map((doc) => cohortGrantSchema.parse(doc.data()))
    .find(
      (item) =>
        item.resourceId === cohortId &&
        item.subjectId === subjectId &&
        isGrantActive(item) &&
        hasExactCohortScopes(item),
    );
  if (!parent.exists || !grant) {
    throw new CohortCapabilityError("unavailable", "Cohort is unavailable");
  }
  const cohort = cohortRecordSchema.parse(parent.data());
  if (writing && cohort.lifecycle === "closed") {
    throw new CohortCapabilityError("forbidden", "This cohort is closed");
  }
  return ref;
}

export async function listCohortWork(
  cohortId: string,
  subjectId: string,
  db: Firestore = adminDb,
  options: { all?: boolean } = {},
): Promise<CohortWorkView[]> {
  return db.runTransaction(async (transaction) => {
    const ref = await authorize(transaction, db, cohortId, subjectId);
    const query = ref.collection("work").orderBy("createdAt", "desc");
    const snapshot = await transaction.get(
      options.all ? query : query.limit(100),
    );
    return snapshot.docs
      .map((doc) => recordSchema.parse(doc.data()))
      .filter((item) => !item.withdrawnAt)
      .map(({ subjectId: author, withdrawnAt: _withdrawn, ...item }) => ({
        ...item,
        canWithdraw: author === subjectId,
      }));
  });
}

/** Copies only the reviewed text; it never resolves or grants access to a source Project. */
export async function shareCohortWork(
  cohortId: string,
  subjectId: string,
  input: CohortWorkInput,
  db: Firestore = adminDb,
) {
  const value = cohortWorkInputSchema.parse(input);
  return db.runTransaction(async (transaction) => {
    const ref = await authorize(transaction, db, cohortId, subjectId, true);
    const target = ref.collection("work").doc(value.id);
    const [existing, withdrawn] = await Promise.all([
      transaction.get(target),
      transaction.get(ref.collection("workWithdrawals").doc(value.id)),
    ]);
    if (withdrawn.exists) {
      throw new CohortCapabilityError(
        "invalid-input",
        "This contribution was withdrawn. Start a new contribution to share again.",
      );
    }
    if (existing.exists) {
      if (recordSchema.parse(existing.data()).subjectId !== subjectId) {
        throw new CohortCapabilityError(
          "unavailable",
          "Shared item is unavailable",
        );
      }
      const saved = cohortWorkInputSchema.parse(
        Object.fromEntries(
          Object.keys(value).map((key) => [key, existing.data()?.[key]]),
        ),
      );
      if (JSON.stringify(saved) !== JSON.stringify(value)) {
        throw new CohortCapabilityError(
          "invalid-input",
          "Your earlier contribution was saved. Close and reopen this form to share something new.",
        );
      }
      return;
    }
    if (
      value.meetingId &&
      !(await transaction.get(ref.collection("meetings").doc(value.meetingId)))
        .exists
    ) {
      throw new CohortCapabilityError(
        "invalid-input",
        "Choose a session in this cohort",
      );
    }
    transaction.create(target, {
      ...value,
      subjectId,
      createdAt: new Date().toISOString(),
      withdrawnAt: null,
    });
  });
}

export async function withdrawCohortWork(
  cohortId: string,
  subjectId: string,
  id: string,
  db: Firestore = adminDb,
) {
  return db.runTransaction(async (transaction) => {
    const ref = cohortDocument(cohortIdSchema.parse(cohortId), db);
    const target = ref.collection("work").doc(z.string().uuid().parse(id));
    const snapshot = await transaction.get(target);
    if (
      !snapshot.exists ||
      recordSchema.parse(snapshot.data()).subjectId !== subjectId
    ) {
      throw new CohortCapabilityError(
        "unavailable",
        "Shared item is unavailable",
      );
    }
    // Keep the withdrawal receipt; remove the material, including any private URLs.
    transaction.set(ref.collection("workWithdrawals").doc(id), {
      id,
      subjectId,
      withdrawnAt: new Date().toISOString(),
    });
    transaction.delete(target);
  });
}
