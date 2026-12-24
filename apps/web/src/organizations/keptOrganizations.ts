import "server-only";

import type { Firestore } from "firebase-admin/firestore";

import type { OrganizationRecordV1 } from "@/organizationRecord/contracts";
import {
  isOrganizationGrantActive,
  isPublicOrganization,
} from "@/organizationRecord/policy";
import {
  organizationFromSnapshot,
  parseGrantSnapshot,
} from "@/organizationRecord/repository";
import {
  ORGANIZATION_GRANTS_SUBCOLLECTION,
  ORGANIZATIONS_COLLECTION,
} from "@/organizationRecord/storagePaths";
import { adminDb } from "@/services/firebaseAdmin";

/**
 * Every public Organization a person keeps: an owner's or steward's active
 * grant. With `subjectId`, only the ones that person keeps.
 */
export async function keptOrganizations(
  db: Firestore = adminDb,
  subjectId?: string,
): Promise<OrganizationRecordV1[]> {
  const all = db.collectionGroup(ORGANIZATION_GRANTS_SUBCOLLECTION);
  const grants = await (
    subjectId ? all.where("subjectId", "==", subjectId) : all
  ).get();
  const ids = new Set(
    grants.docs.flatMap((document) => {
      const [root, id] = document.ref.path.split("/");
      if (root !== ORGANIZATIONS_COLLECTION || !id) {
        return [];
      }
      try {
        const grant = parseGrantSnapshot(document, id);
        return grant?.subjectKind === "person" &&
          grant.role !== "viewer" &&
          isOrganizationGrantActive(grant)
          ? [id]
          : [];
      } catch {
        return [];
      }
    }),
  );
  const records = await Promise.all(
    [...ids].map(async (id) => {
      try {
        return organizationFromSnapshot(
          await db.collection(ORGANIZATIONS_COLLECTION).doc(id).get(),
        );
      } catch {
        return null;
      }
    }),
  );
  return records.flatMap((record) =>
    record && isPublicOrganization(record) ? [record] : [],
  );
}
