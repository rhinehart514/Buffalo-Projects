import "server-only";

import type { ProjectReference } from "@buffalo/schema";
import type { Firestore, Transaction } from "firebase-admin/firestore";

import {
  projectAuthoritySchema,
  projectRelationship,
  type ProjectAuthority,
} from "./relationships";

import { isBuilderAccountDisabled } from "@/domain/builderStatus";
import { publicProfilesOpen } from "@/domain/publicProfiles";
import { BuildForbidden } from "@/lib/operationErrors";
import { projectDocument } from "@/projects/repository";
import { adminDb } from "@/services/firebaseAdmin";

/** Grant and account state are read inside the same transaction as the write. */
export async function requireProjectAccess(
  transaction: Transaction,
  reference: ProjectReference,
  actorId: string,
  access: "owner" | "edit" | "read" = "owner",
  database: Firestore = adminDb,
): Promise<ProjectAuthority> {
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
  return project;
}

/**
 * Batched form of currentPublicProject for list reads: one getAll for every
 * distinct owner and Project instead of two reads per record.
 */
export async function currentPublicProjects(
  entries: readonly {
    readonly reference: ProjectReference;
    readonly fingerprint: string;
  }[],
  database: Firestore = adminDb,
  fingerprintFor: (project: ProjectAuthority) => string,
): Promise<boolean[]> {
  if (entries.length === 0) {
    return [];
  }
  // While public pages are closed, no Project is public to anyone.
  if (!publicProfilesOpen()) {
    return entries.map(() => false);
  }
  const ownerRefs = new Map(
    entries.map(({ reference }) => [
      reference.ownerId,
      database.collection("builders").doc(reference.ownerId),
    ]),
  );
  const projectRefs = new Map(
    entries.map(({ reference }) => [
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
  return entries.map(({ reference, fingerprint }) => {
    const owner = byPath.get(ownerRefs.get(reference.ownerId)?.path ?? "");
    const document = byPath.get(
      projectRefs.get(`${reference.ownerId}/${reference.projectId}`)?.path ??
        "",
    );
    if (!owner?.exists || !document?.exists) {
      return false;
    }
    const project = projectAuthoritySchema.safeParse(document.data());
    return (
      !isBuilderAccountDisabled(owner.data() ?? {}) &&
      project.success &&
      project.data.privacy === "public" &&
      fingerprintFor(project.data) === fingerprint
    );
  });
}

/** Every public read checks current source visibility; no CDN stores private authority. */
export async function currentPublicProject(
  reference: ProjectReference,
  fingerprint: string,
  database: Firestore = adminDb,
  fingerprintFor: (project: ProjectAuthority) => string,
): Promise<boolean> {
  if (!publicProfilesOpen()) {
    return false;
  }
  const [owner, document] = await Promise.all([
    database.collection("builders").doc(reference.ownerId).get(),
    projectDocument(reference.ownerId, reference.projectId, database).get(),
  ]);
  const project = projectAuthoritySchema.safeParse(document.data());
  return (
    owner.exists &&
    !isBuilderAccountDisabled(owner.data() ?? {}) &&
    document.exists &&
    project.success &&
    project.data.privacy === "public" &&
    fingerprintFor(project.data) === fingerprint
  );
}
