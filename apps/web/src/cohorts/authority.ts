import "server-only";
import type { Firestore, Transaction } from "firebase-admin/firestore";

import {
  cohortGrantSchema,
  cohortIdSchema,
  cohortRecordSchema,
} from "./contracts";
import { CohortCapabilityError } from "./errors";
import {
  hasExactCohortScopes,
  isGrantActive,
  canRolePerform,
  type CohortOperation,
} from "./policy";
import { cohortDocument } from "./repository";

export async function requireCohortAuthority(
  transaction: Transaction,
  db: Firestore,
  cohortId: string,
  subjectId: string,
  options: {
    convener?: boolean;
    operation?: CohortOperation;
    writing?: boolean;
    unavailableMessage?: string;
  } = {},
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
        (!options.convener || item.role === "convener") &&
        (!options.operation || canRolePerform(item.role, options.operation)) &&
        isGrantActive(item) &&
        hasExactCohortScopes(item),
    );
  if (!parent.exists || !grant) {
    throw new CohortCapabilityError(
      "unavailable",
      options.unavailableMessage ?? "Cohort is unavailable",
    );
  }
  const cohort = cohortRecordSchema.parse(parent.data());
  if (options.writing && cohort.lifecycle === "closed") {
    throw new CohortCapabilityError("forbidden", "This cohort is closed");
  }
  return { ref, cohort, grant };
}
