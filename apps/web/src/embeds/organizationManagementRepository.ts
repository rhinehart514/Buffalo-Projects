import "server-only";

import type { Firestore } from "firebase-admin/firestore";

import { embedConfigurationSchema } from "./contracts";
import {
  OrganizationEmbedConflict,
  OrganizationEmbedUnavailable,
  prepareOrganizationEmbedConfiguration,
  type OrganizationEmbedWrite,
} from "./organizationManagement";
import {
  configurationDocumentId,
  EMBED_CONFIGURATIONS_COLLECTION,
} from "./repository";

import {
  parseOrganizationGrant,
  parseOrganizationRecord,
} from "@/organizations/contracts";
import { authorizeOrganizationOperation } from "@/organizations/policy";
import {
  ORGANIZATIONS_COLLECTION,
  ORGANIZATION_GRANTS_SUBCOLLECTION,
} from "@/organizations/storagePaths";
import { adminDb } from "@/services/firebaseAdmin";

/** Recheck authority and revisions in the same transaction as distribution changes. */
export function writeOrganizationEmbedConfiguration(
  input: OrganizationEmbedWrite,
  db: Firestore = adminDb,
) {
  const organizationRef = db
    .collection(ORGANIZATIONS_COLLECTION)
    .doc(input.organizationId);
  const embedRef = db
    .collection(EMBED_CONFIGURATIONS_COLLECTION)
    .doc(configurationDocumentId("organization", input.organizationId));
  return db.runTransaction(async (transaction) => {
    const [organizationSnapshot, grantSnapshots, embedSnapshot] =
      await Promise.all([
        transaction.get(organizationRef),
        transaction.get(
          organizationRef.collection(ORGANIZATION_GRANTS_SUBCOLLECTION),
        ),
        transaction.get(embedRef),
      ]);
    if (!organizationSnapshot.exists) {
      throw new OrganizationEmbedUnavailable();
    }
    const organization = parseOrganizationRecord(organizationSnapshot.data());
    const grants = grantSnapshots.docs.map((snapshot) =>
      parseOrganizationGrant(snapshot.data()),
    );
    const authority = authorizeOrganizationOperation({
      organizationId: organization.id,
      actor: { subjectId: input.subject.uid, kind: "person" },
      operation: "publish",
      grants,
    });
    if (!authority.allowed || organization.id !== input.organizationId) {
      throw new OrganizationEmbedUnavailable();
    }
    if (organization.revision !== input.command.expectedOrganizationRevision) {
      throw new OrganizationEmbedConflict(
        "Organization changed. Reload before saving.",
      );
    }
    const current = embedSnapshot.exists
      ? embedConfigurationSchema.parse(embedSnapshot.data())
      : null;
    if (
      current &&
      (current.resourceId !== organization.id ||
        current.resourceType !== "organization")
    ) {
      throw new OrganizationEmbedUnavailable();
    }
    const configuration = prepareOrganizationEmbedConfiguration(
      organization.id,
      input.command,
      current,
    );
    transaction.set(embedRef, configuration);
    return configuration;
  });
}
