import {
  type DocumentSnapshot,
  type Firestore,
  type Transaction,
} from "firebase-admin/firestore";

import { decryptField } from "@/lib/tokenEncryption";
import { hydrateProject, PersistedRecordError } from "@/projects/persistence";
import { adminDb } from "@/services/firebaseAdmin";
import type { Project } from "@/types/domain";

/** The inherited Firestore location for Projects owned by one builder. */
export function projectCollection(
  storageOwnerId: string,
  database: Firestore = adminDb,
) {
  return database
    .collection("builders")
    .doc(storageOwnerId)
    .collection("projects");
}

/** One Project document, for aggregates that check Project authority in their own transactions. */
export function projectDocument(
  storageOwnerId: string,
  projectId: string,
  database: Firestore = adminDb,
) {
  return projectCollection(storageOwnerId, database).doc(projectId);
}

/**
 * Project documents are projected once at the Projects boundary. Path identity
 * wins over stored fields and encrypted descriptions use the storage owner.
 */
export function projectFromSnapshot(
  snapshot: DocumentSnapshot,
  storageOwnerId: string,
): Project {
  return hydrateProject({
    id: snapshot.id,
    builderId: storageOwnerId,
    data: (snapshot.data() ?? {}) as Parameters<
      typeof hydrateProject
    >[0]["data"],
    decryptDescription: decryptField,
  });
}

/**
 * Quarantine a malformed legacy document without fabricating timestamps or
 * making its valid siblings disappear from a collection read. Unexpected
 * programming and infrastructure errors still propagate.
 */
function safeProjectFromSnapshot(
  snapshot: DocumentSnapshot,
  storageOwnerId: string,
): Project | null {
  try {
    return projectFromSnapshot(snapshot, storageOwnerId);
  } catch (error) {
    if (!(error instanceof PersistedRecordError)) {
      throw error;
    }
    console.error("[projects] quarantined malformed persisted Project", {
      projectId: snapshot.id,
      field: error.field,
    });
    return null;
  }
}

/** Owner-subcollection read retained for inherited adapters and imports. */
export async function getProjects(builderId: string): Promise<Project[]> {
  const snapshot = await projectCollection(builderId)
    .orderBy("order", "asc")
    .get();
  return snapshot.docs.flatMap((doc) => {
    const project = safeProjectFromSnapshot(doc, builderId);
    return project ? [project] : [];
  });
}

/** Owner-subcollection lookup retained for inherited adapters and imports. */
export async function getProject(
  builderId: string,
  projectId: string,
): Promise<Project | null> {
  const snapshot = await projectCollection(builderId).doc(projectId).get();
  return snapshot.exists ? safeProjectFromSnapshot(snapshot, builderId) : null;
}

export interface EditableProjectResolution {
  project: Project;
  /** The storage-home builder (path owner). All writes target this id. */
  storageOwnerId: string;
  /** True when the editor is the storage-home builder, not a co-owner. */
  isStorageOwner: boolean;
}

export interface ReadableProjectResolution extends EditableProjectResolution {
  /** Collaborators may inspect the Project, but cannot mutate Project content. */
  access: "owner" | "co_owner" | "collaborator";
}

/** Resolve equal-owner editing without changing the inherited route contract. */
export async function resolveEditableProject(
  projectId: string,
  editorUid: string,
): Promise<EditableProjectResolution | null> {
  const own = await getProject(editorUid, projectId);
  if (own) {
    return { project: own, storageOwnerId: editorUid, isStorageOwner: true };
  }

  const coOwned = await adminDb
    .collectionGroup("projects")
    .where("coOwnerIds", "array-contains", editorUid)
    .get();
  const match = coOwned.docs.find((doc) => doc.id === projectId);
  const storageOwnerId = match?.ref.parent.parent?.id;
  if (!match || !storageOwnerId) {
    return null;
  }
  const project = safeProjectFromSnapshot(match, storageOwnerId);
  if (!project) {
    return null;
  }
  return {
    project,
    storageOwnerId,
    isStorageOwner: false,
  };
}

/**
 * Resolve authenticated Project reads through the server boundary.
 *
 * Project documents can contain `shareToken`, so collaborators never read the
 * raw Firestore document. The authenticated Project API uses this resolver and
 * then serializes with `projectSchema`, which omits the credential.
 */
export async function resolveReadableProject(
  projectId: string,
  viewerUid: string,
): Promise<ReadableProjectResolution | null> {
  const editable = await resolveEditableProject(projectId, viewerUid);
  if (editable) {
    return {
      ...editable,
      access: editable.isStorageOwner ? "owner" : "co_owner",
    };
  }

  const collaborated = await adminDb
    .collectionGroup("projects")
    .where("collaboratorIds", "array-contains", viewerUid)
    .get();
  const match = collaborated.docs.find((doc) => doc.id === projectId);
  const storageOwnerId = match?.ref.parent.parent?.id;
  if (!match || !storageOwnerId) {
    return null;
  }
  const project = safeProjectFromSnapshot(match, storageOwnerId);
  if (!project) {
    return null;
  }
  return {
    project,
    storageOwnerId,
    isStorageOwner: false,
    access: "collaborator",
  };
}

/** Public-record lookup by id or slug, including explicitly co-owned Projects. */
export async function getProjectById(
  builderId: string,
  projectId: string,
): Promise<Project | null> {
  const resolved = await resolveProjectReference(builderId, projectId);
  return resolved
    ? safeProjectFromSnapshot(resolved.snapshot, resolved.storageOwnerId)
    : null;
}

/** Resolve a handle owner's id/slug to its actual storage owner, including current co-ownership. */
export async function resolveProjectReference(
  builderId: string,
  projectId: string,
  database: Firestore = adminDb,
  transaction?: Transaction,
): Promise<{ snapshot: DocumentSnapshot; storageOwnerId: string } | null> {
  const projects = projectCollection(builderId, database);
  const direct = projects.doc(projectId);
  let snapshot = transaction
    ? await transaction.get(direct)
    : await direct.get();
  if (!snapshot.exists) {
    const query = projects.where("slug", "==", projectId).limit(1);
    const slugSnapshot = transaction
      ? await transaction.get(query)
      : await query.get();
    snapshot = slugSnapshot.docs[0] ?? snapshot;
  }

  if (snapshot.exists) {
    return { snapshot, storageOwnerId: builderId };
  }

  const query = database
    .collectionGroup("projects")
    .where("coOwnerIds", "array-contains", builderId);
  const coOwned = transaction
    ? await transaction.get(query)
    : await query.get();
  const match = coOwned.docs.find(
    (doc) => doc.id === projectId || doc.data()?.["slug"] === projectId,
  );
  if (!match) {
    return null;
  }
  const storageOwnerId = match.ref.parent.parent?.id;
  return storageOwnerId ? { snapshot: match, storageOwnerId } : null;
}

/**
 * The Project index for one builder: storage-owned Projects keep explicit
 * order; co-owned Projects follow by recent activity. Visibility is applied by
 * public serializers, not this private owner read.
 */
export async function getBuilderProjects(
  builderId: string,
): Promise<Project[]> {
  return editableProjects(builderId, adminDb);
}

async function editableProjects(
  builderId: string,
  database: Firestore,
): Promise<Project[]> {
  const [ownSnapshot, coOwnedSnapshot] = await Promise.all([
    projectCollection(builderId, database).orderBy("order", "asc").get(),
    database
      .collectionGroup("projects")
      .where("coOwnerIds", "array-contains", builderId)
      .get(),
  ]);

  const own = ownSnapshot.docs.flatMap((doc) => {
    const project = safeProjectFromSnapshot(doc, builderId);
    return project ? [project] : [];
  });
  const seen = new Set(own.map((project) => project.id));
  const coOwned = coOwnedSnapshot.docs
    .filter((doc) => !seen.has(doc.id))
    .flatMap((doc) => {
      const project = safeProjectFromSnapshot(
        doc,
        doc.ref.parent.parent?.id ?? builderId,
      );
      return project ? [project] : [];
    })
    .sort(
      (left, right) =>
        right.lastActiveAt.getTime() - left.lastActiveAt.getTime(),
    );

  return [...own, ...coOwned];
}

/**
 * Every Project one builder is a member of, for authenticated reads only:
 * owned and co-owned Projects (as `getBuilderProjects`), then Projects they
 * collaborate on by recent activity. Public paths must keep using
 * `getBuilderProjects`, which never includes collaborations.
 */
export async function getMemberProjects(
  uid: string,
  database: Firestore = adminDb,
): Promise<Project[]> {
  const [editable, collaboratedSnapshot] = await Promise.all([
    editableProjects(uid, database),
    database
      .collectionGroup("projects")
      .where("collaboratorIds", "array-contains", uid)
      .get(),
  ]);
  const seen = new Set(
    editable.map((project) => `${project.builderId}/${project.id}`),
  );
  const collaborated = collaboratedSnapshot.docs
    .flatMap((doc) => {
      const storageOwnerId = doc.ref.parent.parent?.id;
      if (!storageOwnerId || seen.has(`${storageOwnerId}/${doc.id}`)) {
        return [];
      }
      seen.add(`${storageOwnerId}/${doc.id}`);
      const project = safeProjectFromSnapshot(doc, storageOwnerId);
      return project ? [project] : [];
    })
    .sort(
      (left, right) =>
        right.lastActiveAt.getTime() - left.lastActiveAt.getTime(),
    );
  return [...editable, ...collaborated];
}

type ProjectPagePresence = Pick<
  Project,
  "builderId" | "coOwnerIds" | "ownerPageHidden" | "ownerPageVisible"
>;

/** Fail-closed per-owner publication for co-owned Projects. */
export function isProjectVisibleOnBuilderPage(
  project: ProjectPagePresence,
  builderId: string,
): boolean {
  if ((project.ownerPageHidden ?? []).includes(builderId)) {
    return false;
  }
  if (project.builderId === builderId) {
    return true;
  }
  if (!(project.coOwnerIds ?? []).includes(builderId)) {
    return false;
  }
  return (project.ownerPageVisible ?? []).includes(builderId);
}
