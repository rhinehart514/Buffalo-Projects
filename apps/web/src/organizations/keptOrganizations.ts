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
import { logger } from "@/utils/logger";

/** One that can't be read is left out of the list, and the log says which. */
async function readOrSkip<T>(
  what: "grant" | "record",
  organizationId: string,
  read: () => T | Promise<T>,
): Promise<T | null> {
  try {
    return await read();
  } catch (error) {
    logger.warn(`Skipping an unreadable Organization ${what}`, {
      organizationId,
      error: error instanceof Error ? error.message : String(error),
    });
    return null;
  }
}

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
  const ids = await Promise.all(
    grants.docs.map(async (document) => {
      const [root, id] = document.ref.path.split("/");
      if (root !== ORGANIZATIONS_COLLECTION || !id) {
        return null;
      }
      const grant = await readOrSkip("grant", id, () =>
        parseGrantSnapshot(document, id),
      );
      return grant?.subjectKind === "person" &&
        grant.role !== "viewer" &&
        isOrganizationGrantActive(grant)
        ? id
        : null;
    }),
  );
  const records = await Promise.all(
    [...new Set(ids.filter((id) => id !== null))].map((id) =>
      readOrSkip("record", id, async () =>
        organizationFromSnapshot(
          await db.collection(ORGANIZATIONS_COLLECTION).doc(id).get(),
        ),
      ),
    ),
  );
  return records.flatMap((record) =>
    record && isPublicOrganization(record) ? [record] : [],
  );
}
