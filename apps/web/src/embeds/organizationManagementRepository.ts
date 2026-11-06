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

import { readOrganizationAuthority } from "@/organizations/transactionAuthority";
import { adminDb } from "@/services/firebaseAdmin";

/** Recheck authority and revisions in the same transaction as distribution changes. */
export function writeOrganizationEmbedConfiguration(
  input: OrganizationEmbedWrite,
  db: Firestore = adminDb,
) {
  const embedRef = db
    .collection(EMBED_CONFIGURATIONS_COLLECTION)
    .doc(configurationDocumentId("organization", input.organizationId));
  return db.runTransaction(async (transaction) => {
    const [{ organization, decision }, embedSnapshot] = await Promise.all([
      readOrganizationAuthority(
        transaction,
        db,
        input.organizationId,
        { subjectId: input.subject.uid, kind: "person" },
        "publish",
        { parsing: "stored" },
      ),
      transaction.get(embedRef),
    ]);
    if (
      !organization ||
      !decision.allowed ||
      organization.id !== input.organizationId
    ) {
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
