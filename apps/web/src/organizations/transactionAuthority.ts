import "server-only";

import {
  organizationGrantSchema,
  organizationRecordSchema,
} from "@buffalo/schema";
import type { Firestore, Transaction } from "firebase-admin/firestore";

import {
  authorizeOrganizationOperation,
  type OrganizationActor,
  type OrganizationOperation,
} from "@/organizationRecord/policy";
import {
  organizationFromSnapshot,
  parseGrantSnapshot,
} from "@/organizationRecord/repository";
import {
  ORGANIZATIONS_COLLECTION,
  ORGANIZATION_GRANTS_SUBCOLLECTION,
} from "@/organizationRecord/storagePaths";

export async function readOrganizationAuthority(
  transaction: Transaction,
  database: Firestore,
  organizationId: string,
  actor: OrganizationActor,
  operation: OrganizationOperation,
  {
    parsing = "hydrated",
    requireExistingOrganization = false,
  }: {
    parsing?: "hydrated" | "stored";
    requireExistingOrganization?: boolean;
  } = {},
) {
  const root = database
    .collection(ORGANIZATIONS_COLLECTION)
    .doc(organizationId);
  const snapshot = await transaction.get(root);
  // Embeds historically validate the stored identities; management hydrates
  // document ids and Firestore timestamps before validating older records.
  const organization =
    parsing === "stored"
      ? snapshot.exists
        ? organizationRecordSchema.parse(snapshot.data())
        : null
      : organizationFromSnapshot(snapshot);
  const grantSnapshots =
    !organization && (requireExistingOrganization || parsing === "stored")
      ? []
      : (
          await transaction.get(
            root.collection(ORGANIZATION_GRANTS_SUBCOLLECTION),
          )
        ).docs;
  const grants = grantSnapshots
    .map((grant) =>
      parsing === "stored"
        ? organizationGrantSchema.parse(grant.data())
        : parseGrantSnapshot(grant, organizationId),
    )
    .filter((grant) => grant !== null);
  const decision = authorizeOrganizationOperation({
    actor,
    organizationId:
      parsing === "stored" && organization ? organization.id : organizationId,
    grants,
    operation,
  });
  return { organization, grants, decision };
}
