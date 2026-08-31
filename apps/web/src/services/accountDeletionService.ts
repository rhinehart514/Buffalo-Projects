import {
  FieldValue,
  type DocumentReference,
  type QueryDocumentSnapshot,
} from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";
import { z } from "zod";

import { adminDb } from "@/services/firebaseAdmin";

/**
 * Top-level documents whose storage home is the account id. A document root
 * is deleted recursively so future account-owned subcollections cannot be
 * stranded by this endpoint.
 */
const ACCOUNT_ROOT_COLLECTIONS = [
  "users",
  "notificationPrefs", // legacy top-level notification preferences
  "builderSearchIndex",
  "notifications", // legacy /notifications/{uid}/messages tree
  "user_activity",
  "teachers", // legacy educator profile
  "operatorInteractions",
] as const;

/** Storage prefixes that are owned directly by an account. */
const ACCOUNT_STORAGE_PREFIXES = [
  "profile_images",
  "covers",
  "project-images",
  "evidence",
  "temp_uploads",
] as const;

/**
 * Legacy and current top-level collections that store an account id in a
 * field. Keep this list explicit: deleting a document because a user's id
 * merely appears in unrelated content would destroy somebody else's data.
 */
const ACCOUNT_LINKS: ReadonlyArray<{
  collection: string;
  fields: readonly string[];
}> = [
  { collection: "workspaces", fields: ["ownerId", "userId", "creatorUid"] },
  { collection: "groups", fields: ["ownerId"] },
  { collection: "edWorkspaces", fields: ["educatorId"] },
  { collection: "classes", fields: ["ownerId"] },
  { collection: "submissions", fields: ["studentId"] },
  { collection: "comments", fields: ["userId"] },
  { collection: "notifications", fields: ["userId"] },
  { collection: "memberships", fields: ["builderId"] },
  { collection: "pods", fields: ["ownerId", "userId", "creatorUid"] },
  { collection: "milestones", fields: ["builderId", "userId"] },
  { collection: "workEntries", fields: ["builderId", "userId"] },
  { collection: "rawWorkEvents", fields: ["builderId", "userId"] },
  // Retired product collections stay in the ownership-deletion map until a
  // production retention/export migration confirms that no records remain.
  { collection: "externalProjectRefs", fields: ["builderId", "userId"] },
  { collection: "vouches", fields: ["builderId"] },
  { collection: "vouchTokens", fields: ["builderId"] },
  {
    collection: "project_invites",
    fields: ["ownerId", "inviterId", "inviteeId", "acceptedBy"],
  },
  {
    collection: "projectInvites",
    fields: ["ownerId", "inviterId", "inviteeId", "acceptedBy"],
  },
  { collection: "contribution_requests", fields: ["requesterId", "builderId"] },
  { collection: "invite_events", fields: ["inviterId", "inviteeId"] },
  { collection: "discoveryEvents", fields: ["builderId"] },
  { collection: "eventClaims", fields: ["builderId", "userId"] },
  { collection: "page_views", fields: ["builderId"] },
  { collection: "pageViews", fields: ["builderId"] },
  { collection: "proof_clicks", fields: ["builderId"] },
  {
    collection: "notificationDeliveries",
    fields: ["recipientBuilderId", "userId", "builderId"],
  },
  {
    collection: "scheduledNotifications",
    fields: ["recipientBuilderId", "userId", "builderId"],
  },
  { collection: "profile_view_aggregations", fields: ["builderId"] },
  { collection: "view_notification_log", fields: ["builderId"] },
  { collection: "agentActions", fields: ["invokedFor.builderId"] },
  { collection: "verifierFlags", fields: ["builderId"] },
  { collection: "employerMatches", fields: ["builderId"] },
] as const;

type DeleteCandidate = DocumentReference;
type StorageFile = { delete(): Promise<unknown> };
type ListStorageFiles = (prefix: string) => Promise<StorageFile[]>;

export const ACCOUNT_DELETION_OWNERSHIP_TRANSFER_CODE =
  "ACCOUNT_DELETION_OWNERSHIP_TRANSFER_REQUIRED" as const;

export class AccountDeletionOwnershipError extends Error {
  readonly code = ACCOUNT_DELETION_OWNERSHIP_TRANSFER_CODE;
  readonly projectIds: string[];

  constructor(projectIds: string[]) {
    super(
      "Account deletion is paused because one or more shared Projects still use this account as their storage owner.",
    );
    this.name = "AccountDeletionOwnershipError";
    this.projectIds = projectIds;
  }
}

type ProjectOwnershipRecord = {
  ref: DeleteCandidate;
  storageOwnerId: string;
  coOwnerIds: string[];
};

function storageOwnerIdForProject(ref: DeleteCandidate): string | null {
  const segments = ref.path.split("/");
  return segments[0] === "builders" && segments[2] === "projects"
    ? (segments[1] ?? null)
    : null;
}

function projectIdForRef(ref: DeleteCandidate): string {
  return ref.path.split("/").at(-1) ?? ref.path;
}

async function getProjectOwnershipRecords(
  uid: string,
): Promise<ProjectOwnershipRecord[]> {
  const [ownedProjects, coOwnedProjects] = await Promise.all([
    adminDb.collection("builders").doc(uid).collection("projects").get(),
    adminDb
      .collectionGroup("projects")
      .where("coOwnerIds", "array-contains", uid)
      .get(),
  ]);

  const docsByPath = new Map<string, QueryDocumentSnapshot>();
  for (const document of [...ownedProjects.docs, ...coOwnedProjects.docs]) {
    docsByPath.set(document.ref.path, document);
  }

  const records: ProjectOwnershipRecord[] = [];
  const malformedProjectIds: string[] = [];
  for (const document of docsByPath.values()) {
    const storageOwnerId = storageOwnerIdForProject(document.ref);
    if (!storageOwnerId) {
      continue;
    }
    const rawCoOwnerIds = document.get("coOwnerIds");
    const parsedCoOwnerIds =
      rawCoOwnerIds === undefined
        ? z.array(z.string()).safeParse([])
        : z.array(z.string()).safeParse(rawCoOwnerIds);
    if (!parsedCoOwnerIds.success) {
      malformedProjectIds.push(projectIdForRef(document.ref));
      continue;
    }
    records.push({
      ref: document.ref,
      storageOwnerId,
      coOwnerIds: parsedCoOwnerIds.data,
    });
  }

  if (malformedProjectIds.length > 0) {
    throw new AccountDeletionOwnershipError(malformedProjectIds);
  }
  return records;
}

async function prepareProjectOwnership(
  uid: string,
): Promise<DeleteCandidate[]> {
  const projects = await getProjectOwnershipRecords(uid);
  const storageOwnedSharedProjects = projects.filter(
    ({ storageOwnerId, coOwnerIds }) =>
      storageOwnerId === uid && coOwnerIds.length > 0,
  );

  if (storageOwnedSharedProjects.length > 0) {
    throw new AccountDeletionOwnershipError(
      storageOwnedSharedProjects.map(({ ref }) => projectIdForRef(ref)),
    );
  }

  // A departing co-owner only leaves the membership. The storage-home owner
  // and the Project document remain intact.
  return projects
    .filter(
      ({ storageOwnerId, coOwnerIds }) =>
        storageOwnerId !== uid && coOwnerIds.includes(uid),
    )
    .map(({ ref }) => ref);
}

async function removeProjectMemberships(
  refs: DeleteCandidate[],
  uid: string,
): Promise<void> {
  if (refs.length === 0) {
    return;
  }

  const batch = adminDb.batch();
  for (const ref of refs) {
    batch.update(ref, {
      coOwnerIds: FieldValue.arrayRemove(uid),
      ownerPageVisible: FieldValue.arrayRemove(uid),
      ownerPageHidden: FieldValue.arrayRemove(uid),
      [`ownerContributions.${uid}`]: FieldValue.delete(),
    });
  }
  await batch.commit();
}

async function listAccountStorageFiles(prefix: string): Promise<StorageFile[]> {
  const [files] = await getStorage().bucket().getFiles({ prefix });
  return files;
}

async function deleteAccountStorage(
  uid: string,
  listFiles: ListStorageFiles,
): Promise<number> {
  const filesByPrefix = await Promise.all(
    ACCOUNT_STORAGE_PREFIXES.map((prefix) => listFiles(`${prefix}/${uid}/`)),
  );
  const files = filesByPrefix.flat();
  await Promise.all(files.map((file) => file.delete()));
  return files.length;
}

async function collectTree(ref: DeleteCandidate): Promise<DeleteCandidate[]> {
  const refs: DeleteCandidate[] = [ref];
  const subcollections = await ref.listCollections();

  for (const collection of subcollections) {
    const documents = await collection.listDocuments();
    for (const document of documents) {
      refs.push(...(await collectTree(document)));
    }
  }

  return refs;
}

async function queryLinkedDocuments(
  collection: string,
  field: string,
  uid: string,
): Promise<DeleteCandidate[]> {
  const snapshot = await adminDb
    .collection(collection)
    .where(field, "==", uid)
    .get();
  return snapshot.docs.map((document) => document.ref);
}

async function collectHandleIndexDocuments(
  uid: string,
  handle: string | undefined,
): Promise<DeleteCandidate[]> {
  const refs: DeleteCandidate[] = [];
  const handleIndex = adminDb.collection("handleIndex");

  if (handle?.trim()) {
    refs.push(handleIndex.doc(handle.trim()));
  }

  // Current writes use `uid`; older deployments used one of these names.
  // Query all known forms so a handle alias cannot survive account deletion.
  for (const field of ["uid", "builderId", "userId"] as const) {
    const snapshot = await handleIndex.where(field, "==", uid).get();
    refs.push(...snapshot.docs.map((document) => document.ref));
  }

  return refs;
}

/**
 * Remove all Firestore data owned by one account. No Auth mutation happens in
 * this helper; callers must await it before deleting the Firebase Auth user.
 */
export async function deleteAccountData(
  uid: string,
  handle?: string,
  listStorageFiles: ListStorageFiles = listAccountStorageFiles,
): Promise<{
  firestoreDocumentsDeleted: number;
  storageFilesDeleted: number;
}> {
  const projectMemberships = await prepareProjectOwnership(uid);

  // Storage is cleaned first. If it fails, no Firestore/Auth deletion occurs;
  // retrying is safe because deleting an already-empty prefix is idempotent.
  const storageFilesDeleted = await deleteAccountStorage(uid, listStorageFiles);

  // Leave shared Projects before deleting any of the departing account's
  // Firestore roots. This keeps a retry safe even if later cleanup fails.
  await removeProjectMemberships(projectMemberships, uid);

  const rootRefs: DeleteCandidate[] = [
    adminDb.collection("builders").doc(uid),
    ...ACCOUNT_ROOT_COLLECTIONS.map((collection) =>
      adminDb.collection(collection).doc(uid),
    ),
  ];

  const [handleRefs, linkedRefs] = await Promise.all([
    collectHandleIndexDocuments(uid, handle),
    Promise.all(
      ACCOUNT_LINKS.flatMap(({ collection, fields }) =>
        fields.map((field) => queryLinkedDocuments(collection, field, uid)),
      ),
    ).then((groups) => groups.flat()),
  ]);

  const candidates = [...rootRefs, ...handleRefs, ...linkedRefs];
  const refsByPath = new Map<string, DeleteCandidate>();

  // Expand all roots before deleting anything. This makes the operation
  // idempotent and prevents a nested account collection from being missed.
  for (const candidate of candidates) {
    for (const ref of await collectTree(candidate)) {
      refsByPath.set(ref.path, ref);
    }
  }

  const refs = [...refsByPath.values()];
  const BATCH_SIZE = 500;
  let firestoreDocumentsDeleted = 0;

  for (let start = 0; start < refs.length; start += BATCH_SIZE) {
    const batch = adminDb.batch();
    const chunk = refs.slice(start, start + BATCH_SIZE);
    for (const ref of chunk) {
      batch.delete(ref);
    }
    await batch.commit();
    firestoreDocumentsDeleted += chunk.length;
  }

  return { firestoreDocumentsDeleted, storageFilesDeleted };
}
