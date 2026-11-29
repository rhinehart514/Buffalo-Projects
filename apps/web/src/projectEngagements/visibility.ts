import "server-only";

import type { ProjectReference } from "@buffalo/schema";
import type { Firestore } from "firebase-admin/firestore";

import { queryEngagements } from "./service";

import { invalidateOrganizationById } from "@/organizations/invalidation";
import { withdrawPublishedAsks } from "@/projectAsks/service";
import { projectPageIsPublic } from "@/projects/authority";
import { projectAuthoritySchema } from "@/projects/relationships";
import { projectDocument } from "@/projects/repository";
import { adminDb } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

/**
 * Everything that reads a Project's visibility after it changed (privacy, or
 * the owner taking it off their page): its published asks are withdrawn when
 * its page is no longer public, and every Organization page that credits it
 * is refreshed instead of waiting out its cache.
 */
export async function projectVisibilityChanged(
  reference: ProjectReference,
  options: {
    database?: Firestore;
    invalidate?: (organizationId: string) => void;
  } = {},
): Promise<void> {
  try {
    await refreshAfterVisibilityChange(
      reference,
      options.database ?? adminDb,
      options.invalidate ?? invalidateOrganizationById,
    );
  } catch (error) {
    // The change is already stored. Reads re-check visibility every time, so a
    // missed refresh costs freshness, never a leak.
    logger.error(
      "Could not refresh after a Project's visibility changed:",
      error,
    );
  }
}

async function refreshAfterVisibilityChange(
  reference: ProjectReference,
  database: Firestore,
  invalidate: (organizationId: string) => void,
): Promise<void> {
  const [owner, document] = await Promise.all([
    database.collection("builders").doc(reference.ownerId).get(),
    projectDocument(reference.ownerId, reference.projectId, database).get(),
  ]);
  const project = projectAuthoritySchema.safeParse(document.data());
  const open =
    owner.exists &&
    project.success &&
    projectPageIsPublic(reference.ownerId, owner.data(), project.data);
  if (!open) {
    await withdrawPublishedAsks(reference);
  }
  const organizations = new Set(
    (
      await queryEngagements(database, [
        ["ownerId", reference.ownerId],
        ["projectId", reference.projectId],
      ])
    )
      .filter((record) => record.partyKind === "organization")
      .map((record) => record.partyId),
  );
  for (const organizationId of organizations) {
    invalidate(organizationId);
  }
}
