import "server-only";

import type { ProjectReference } from "@buffalo/schema";
import type {
  DocumentData,
  Firestore,
  Transaction,
} from "firebase-admin/firestore";
import { z } from "zod";

import {
  projectAuthoritySchema,
  projectRelationship,
  type ProjectAuthority,
} from "./relationships";

import {
  builderPrivacySchema,
  resolveBuilderPrivacy,
} from "@/domain/builderPrivacy";
import { isBuilderAccountDisabled } from "@/domain/builderStatus";
import { publicProfilesOpen } from "@/domain/publicProfiles";
import { BuildForbidden } from "@/lib/operationErrors";
import {
  isProjectVisibleOnBuilderPage,
  projectDocument,
} from "@/projects/repository";
import { adminDb } from "@/services/firebaseAdmin";

const ownerPrivacyFieldsSchema = z.object({
  privacy: builderPrivacySchema.optional().catch(undefined),
  profilePublic: z.boolean().optional().catch(undefined),
});

/** Whether the owner's profile is public right now. */
function ownerIsPublic(owner: DocumentData): boolean {
  const fields = ownerPrivacyFieldsSchema.safeParse(owner);
  return (
    publicProfilesOpen() &&
    fields.success &&
    resolveBuilderPrivacy(
      fields.data.privacy,
      fields.data.profilePublic === true,
    ) === "public"
  );
}

/**
 * One rule for "open to others": a Project is open only where its own page is
 * publicly readable. Its owner is active with a public profile, the Project is
 * public, and the owner has not taken it off their page.
 */
export function projectPageIsPublic(
  ownerId: string,
  owner: DocumentData | undefined,
  project: ProjectAuthority,
): boolean {
  return (
    owner !== undefined &&
    !isBuilderAccountDisabled(owner) &&
    ownerIsPublic(owner) &&
    project.privacy === "public" &&
    isProjectVisibleOnBuilderPage(
      {
        builderId: ownerId,
        ownerPageHidden: project.ownerPageHidden,
        ownerPageVisible: project.ownerPageVisible,
      },
      ownerId,
    )
  );
}

export type ProjectAccess = ProjectAuthority & {
  /** Whether the Project's own page is publicly readable right now. */
  readonly pageIsPublic: boolean;
};

/** Grant and account state are read inside the same transaction as the write. */
export async function requireProjectAccess(
  transaction: Transaction,
  reference: ProjectReference,
  actorId: string,
  access: "owner" | "edit" | "read" = "owner",
  database: Firestore = adminDb,
): Promise<ProjectAccess> {
  const [owner, document] = await Promise.all([
    transaction.get(database.collection("builders").doc(reference.ownerId)),
    transaction.get(
      projectDocument(reference.ownerId, reference.projectId, database),
    ),
  ]);
  if (
    !owner.exists ||
    isBuilderAccountDisabled(owner.data() ?? {}) ||
    !document.exists
  ) {
    throw new BuildForbidden("Project is unavailable");
  }
  const parsed = projectAuthoritySchema.safeParse(document.data());
  if (!parsed.success) {
    throw new BuildForbidden("Project is unavailable");
  }
  const project = parsed.data;
  const relationship = projectRelationship(reference.ownerId, project, actorId);
  if (
    !relationship ||
    (access === "owner" && relationship !== "owner") ||
    (access === "edit" && relationship === "collaborator")
  ) {
    throw new BuildForbidden("Project access is required");
  }
  return {
    ...project,
    pageIsPublic: projectPageIsPublic(reference.ownerId, owner.data(), project),
  };
}

/**
 * Batched form of currentPublicProject for list reads: one getAll for every
 * distinct owner and Project instead of two reads per record.
 */
export async function currentPublicProjects(
  references: readonly ProjectReference[],
  database: Firestore = adminDb,
): Promise<(ProjectAuthority | null)[]> {
  if (references.length === 0) {
    return [];
  }
  // While public pages are closed, no Project is public to anyone.
  if (!publicProfilesOpen()) {
    return references.map(() => null);
  }
  const ownerRefs = new Map(
    references.map((reference) => [
      reference.ownerId,
      database.collection("builders").doc(reference.ownerId),
    ]),
  );
  const projectRefs = new Map(
    references.map((reference) => [
      `${reference.ownerId}/${reference.projectId}`,
      projectDocument(reference.ownerId, reference.projectId, database),
    ]),
  );
  const documents = await database.getAll(
    ...ownerRefs.values(),
    ...projectRefs.values(),
  );
  const byPath = new Map(
    documents.map((document) => [document.ref.path, document]),
  );
  return references.map((reference) => {
    const owner = byPath.get(ownerRefs.get(reference.ownerId)?.path ?? "");
    const document = byPath.get(
      projectRefs.get(`${reference.ownerId}/${reference.projectId}`)?.path ??
        "",
    );
    if (!owner?.exists || !document?.exists) {
      return null;
    }
    const project = projectAuthoritySchema.safeParse(document.data());
    return project.success &&
      projectPageIsPublic(reference.ownerId, owner.data(), project.data)
      ? project.data
      : null;
  });
}

/** Every public read checks current source visibility; no CDN stores private authority. */
export async function currentPublicProject(
  reference: ProjectReference,
  database: Firestore = adminDb,
): Promise<ProjectAuthority | null> {
  if (!publicProfilesOpen()) {
    return null;
  }
  const [owner, document] = await Promise.all([
    database.collection("builders").doc(reference.ownerId).get(),
    projectDocument(reference.ownerId, reference.projectId, database).get(),
  ]);
  const project = projectAuthoritySchema.safeParse(document.data());
  return owner.exists &&
    document.exists &&
    project.success &&
    projectPageIsPublic(reference.ownerId, owner.data(), project.data)
    ? project.data
    : null;
}
