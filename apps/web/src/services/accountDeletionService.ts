import type { firestore } from "firebase-admin";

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
  { collection: "projects", fields: ["builderId", "ownerId", "userId"] },
  { collection: "workEntries", fields: ["builderId", "userId"] },
  { collection: "rawWorkEvents", fields: ["builderId", "userId"] },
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

type DeleteCandidate = firestore.DocumentReference;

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
): Promise<{ firestoreDocumentsDeleted: number }> {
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

  return { firestoreDocumentsDeleted };
}
