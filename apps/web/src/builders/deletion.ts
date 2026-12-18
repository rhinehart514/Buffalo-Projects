import {
  FieldValue,
  type DocumentReference,
  type Firestore,
  type QueryDocumentSnapshot,
} from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";
import { z } from "zod";

import { EMAIL_SUBSCRIPTIONS_COLLECTION } from "@/alerts/emailSubscriptions";
import {
  isBuilderAccountDeleting,
  isBuilderAccountDisabled,
} from "@/domain/builderStatus";
import {
  deleteDoorRequestsOf,
  DOOR_REQUESTS_COLLECTION,
} from "@/emailDoor/store";
import { leavePools } from "@/exchanges/poolStore";
import { COHORT_INTEREST_COLLECTION } from "@/incubator/interest";
import { ORGANIZATION_CLAIM_REQUESTS_COLLECTION } from "@/organizations/claimRequests";
import { RECORD_COLLECTIONS } from "@/projectRecord/collectionsStore";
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
  "exchangeAttention", // marker that someone moved on one of the account's exchanges
  "presenceCalendarOwners", // the person's private calendar link
  "recordRepoCandidates", // repositories offered to the person to add
  "projectsVisits", // when the person last looked at Projects
] as const;

/** Storage prefixes that are owned directly by an account. */
const ACCOUNT_STORAGE_PREFIXES = [
  "profile_images",
  "covers",
  "project-images",
  "evidence",
  "temp_uploads",
] as const;

const ACCOUNT_DELETION_OPERATIONS = "accountDeletionOperations";
const accountDeletionIntentSchema = z.object({
  uid: z.string().min(1),
  confirmedHandle: z.string().min(1),
});

export type AccountDeletionIntent = z.infer<typeof accountDeletionIntentSchema>;

function accountDeletionOperationRef(uid: string) {
  return adminDb.collection(ACCOUNT_DELETION_OPERATIONS).doc(uid);
}

/** Persist retry authority outside the Builder tree before cleanup starts. */
export async function beginAccountDeletion(
  uid: string,
  confirmedHandle: string,
): Promise<AccountDeletionIntent> {
  const intent = accountDeletionIntentSchema.parse({
    uid,
    confirmedHandle: confirmedHandle.trim(),
  });
  const builderRef = adminDb.collection("builders").doc(uid);
  const operationRef = accountDeletionOperationRef(uid);
  await adminDb.runTransaction(async (transaction) => {
    const [builder, ownedProjects] = await Promise.all([
      transaction.get(builderRef),
      transaction.get(builderRef.collection("projects")),
    ]);
    if (!builder.exists) {
      throw new Error("Builder disappeared before deletion began");
    }
    const data = builder.data() ?? {};
    if (
      typeof data["handle"] !== "string" ||
      data["handle"] !== intent.confirmedHandle
    ) {
      throw new Error("Builder handle changed before deletion began");
    }
    if (isBuilderAccountDisabled(data) && !isBuilderAccountDeleting(data)) {
      throw new Error("Disabled Builder cannot begin account deletion");
    }

    const blockingProjectIds = blockingStorageOwnedProjectIds(
      ownedProjects.docs,
    );
    if (blockingProjectIds.length > 0) {
      throw new AccountDeletionOwnershipError(blockingProjectIds);
    }

    transaction.set(operationRef, {
      ...intent,
      requestedAt: FieldValue.serverTimestamp(),
    });
    if (!isBuilderAccountDeleting(data)) {
      transaction.update(builderRef, {
        status: "deleting",
        deletionStartedAt: FieldValue.serverTimestamp(),
      });
    }
  });
  return intent;
}

/** A missing Builder may resume deletion only with this server-owned marker. */
export async function getAccountDeletionIntent(
  uid: string,
): Promise<AccountDeletionIntent | null> {
  const snapshot = await accountDeletionOperationRef(uid).get();
  if (!snapshot.exists) {
    return null;
  }
  const parsed = accountDeletionIntentSchema.safeParse(snapshot.data());
  if (!parsed.success || parsed.data.uid !== uid) {
    throw new Error("Malformed account deletion operation");
  }
  return parsed.data;
}

/** Remove retry authority only after Firebase Auth reached terminal deletion. */
export async function completeAccountDeletion(uid: string): Promise<void> {
  await accountDeletionOperationRef(uid).delete();
}

/**
 * Records of the retired build program (Weekly output, build cycles, asks,
 * Exhibits) and both sides of private project exchanges. The program left the
 * site; its stored records remain, so deletion still has to reach them.
 */
export const BUILDING_ACCOUNT_LINKS: ReadonlyArray<{
  collection: string;
  fields: readonly string[];
}> = [
  { collection: "weeklyProductionOutputs", fields: ["ownerId"] },
  { collection: "rollingBuildCycles", fields: ["ownerId"] },
  { collection: "projectAskPublications", fields: ["ownerId"] },
  { collection: "projectExhibits", fields: ["ownerId"] },
  { collection: "projectExchanges", fields: ["responderId", "ownerId"] },
];

/**
 * Legacy and current top-level collections that store an account id in a
 * field. Keep this list explicit: deleting a document because a user's id
 * merely appears in unrelated content would destroy somebody else's data.
 */
const ACCOUNT_LINKS: ReadonlyArray<{
  collection: string;
  fields: readonly string[];
}> = [
  ...BUILDING_ACCOUNT_LINKS,
  // An engagement goes with its Project's storage owner, or with the person
  // it names as the party (an Organization id never equals an account id).
  // A departing co-owner's mentions never delete another owner's engagement.
  { collection: "projectEngagements", fields: ["ownerId", "partyId"] },
  // Links the account handed out to the other side of its Exchanges. The
  // Exchanges themselves live under builders/{uid} and go with that tree.
  { collection: "exchangeLinks", fields: ["uid"] },
  { collection: "askLinks", fields: ["uid"] },
  // A person's place on each team, the invite links they made, and what they
  // or their agents wrote in a team's value columns. The team itself stays
  // with the people still on it (teams/store.ts departTeams runs first).
  { collection: "teamMembers", fields: ["uid"] },
  { collection: "teamInvites", fields: ["invitedBy"] },
  { collection: "teamValues", fields: ["byUid"] },
  { collection: "teamAsks", fields: ["holderId"] },
  // The notes a person sent from the Feedback tab, with any reply.
  { collection: "feedbackNotes", fields: ["uid"] },
  // Every Organization, role or event the account followed or said it cared about.
  { collection: "interests", fields: ["uid"] },
  // The nights the person said they're going to, and their calendar feed
  // tokens, so a subscribed calendar stops answering once the account goes.
  { collection: "presenceMarks", fields: ["uid"] },
  { collection: "presenceCalendars", fields: ["uid"] },
  // The person's place on the profiles beta waitlist (src/waitlist/store.ts).
  { collection: "waitlistEntries", fields: ["uid"] },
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
  // Claimed invite applications are linked at account creation so their
  // remaining lifecycle receipt leaves with the account that claimed them.
  { collection: "applications", fields: ["claimedByUid"] },
  // Retired product collections stay in the ownership-deletion map until a
  // production retention/export migration confirms that no records remain.
  { collection: "externalProjectRefs", fields: ["builderId", "userId"] },
  // A Vouch document also holds its witness's take-back hash, so it leaves with it.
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
  // Retired product and telemetry collections stay in the ownership-deletion
  // map until a production retention/export migration confirms no records remain.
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
  // Agent keys go, not only switched off: label, reach and secret hash
  // included (`leaveProjectRecords` switches them off first).
  { collection: RECORD_COLLECTIONS.agentKeys, fields: ["holderId"] },
  // Share links the person turned on. One on a project others keep stops
  // opening once its owner is gone, so it goes rather than keep their id.
  { collection: RECORD_COLLECTIONS.shareLinks, fields: ["ownerUid"] },
  // Sign-in links the account used (the ones sent to its address go by email).
  { collection: DOOR_REQUESTS_COLLECTION, fields: ["consumedByUid"] },
  // Requests to keep an Organization's page; `forgetSubject` withdraws and
  // deletes them first, this catches one made in between.
  {
    collection: ORGANIZATION_CLAIM_REQUESTS_COLLECTION,
    fields: ["claimantSubjectId"],
  },
  { collection: "verifierFlags", fields: ["builderId"] },
  { collection: "employerMatches", fields: ["builderId"] },
] as const;

type DeleteCandidate = DocumentReference;
type StorageFile = { delete(): Promise<void | [object]> };
type ListStorageFiles = (prefix: string) => Promise<StorageFile[]>;

export const ACCOUNT_DELETION_SHARED_PROJECTS_CODE =
  "ACCOUNT_DELETION_SHARED_PROJECTS" as const;

export class AccountDeletionOwnershipError extends Error {
  readonly code = ACCOUNT_DELETION_SHARED_PROJECTS_CODE;
  readonly projectIds: string[];

  constructor(projectIds: string[]) {
    super(
      "Remove every co-owner from your shared Projects before deleting your account.",
    );
    this.name = "AccountDeletionOwnershipError";
    this.projectIds = projectIds;
  }
}

function blockingStorageOwnedProjectIds(
  documents: readonly QueryDocumentSnapshot[],
): string[] {
  const blockingProjectIds: string[] = [];
  for (const document of documents) {
    const rawCoOwnerIds: unknown = document.get("coOwnerIds");
    const parsedCoOwnerIds =
      rawCoOwnerIds === undefined
        ? z.array(z.string()).safeParse([])
        : z.array(z.string()).safeParse(rawCoOwnerIds);
    if (!parsedCoOwnerIds.success || parsedCoOwnerIds.data.length > 0) {
      blockingProjectIds.push(projectIdForRef(document.ref));
    }
  }
  return blockingProjectIds;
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
    const rawCoOwnerIds: unknown = document.get("coOwnerIds");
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
): Promise<DeleteCandidate[]> {
  const refs: DeleteCandidate[] = [];
  const handleIndex = adminDb.collection("handleIndex");

  // Current writes use `uid`; older deployments used one of these names.
  // Ownership fields, never the deleting Builder's denormalized handle, decide
  // what can be removed. A legacy duplicate may share the canonical owner's
  // handle and must not be able to delete that owner's reservation.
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
  _confirmedHandle?: string,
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

  // Pools hold a person's id beside other people's, so they are edited, not deleted.
  await leavePools(uid);

  const rootRefs: DeleteCandidate[] = [
    adminDb.collection("builders").doc(uid),
    ...ACCOUNT_ROOT_COLLECTIONS.map((collection) =>
      adminDb.collection(collection).doc(uid),
    ),
  ];

  const [handleRefs, linkedRefs] = await Promise.all([
    collectHandleIndexDocuments(uid),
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

/**
 * Collections keyed by an email address rather than the account: Tuesday
 * night sign-ups and the old email alert subscriptions. Both store the
 * address normalized.
 */
export const EMAIL_KEYED_COLLECTIONS = [
  COHORT_INTEREST_COLLECTION,
  EMAIL_SUBSCRIPTIONS_COLLECTION,
] as const;

function addressesOf(email: string | null): string[] {
  return email ? [...new Set([email, email.trim().toLowerCase()])] : [];
}

/**
 * What the account's address signed up for without the account, and every
 * sign-in link sent to it or used by it, deleted. Runs before Firebase Auth
 * forgets the address. Returns how many documents went.
 */
export async function deleteEmailRecordsOf(
  db: Firestore,
  email: string | null,
  uid: string,
): Promise<number> {
  const addresses = addressesOf(email);
  const snapshots = await Promise.all(
    EMAIL_KEYED_COLLECTIONS.flatMap((collection) =>
      addresses.map((address) =>
        db.collection(collection).where("email", "==", address).get(),
      ),
    ),
  );
  const refs = new Map(
    snapshots.flatMap((snapshot) =>
      snapshot.docs.map((document) => [document.ref.path, document.ref]),
    ),
  );
  const batch = db.batch();
  for (const ref of refs.values()) {
    batch.delete(ref);
  }
  if (refs.size > 0) {
    await batch.commit();
  }
  return refs.size + (await deleteDoorRequestsOf(db, email, uid));
}
