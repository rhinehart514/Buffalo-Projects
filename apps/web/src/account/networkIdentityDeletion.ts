import "server-only";

import { randomUUID } from "node:crypto";

import {
  Timestamp,
  type DocumentReference,
  type DocumentSnapshot,
  type Firestore,
  type QueryDocumentSnapshot,
  type QuerySnapshot,
  type WriteBatch,
} from "firebase-admin/firestore";
import { z } from "zod";

import {
  NETWORK_RESOURCES,
  networkResourceTypeForCollection,
} from "./networkResources";

import { invalidatePublicReadModel } from "@/lib/publicReadCache";
import {
  ORGANIZATION_INVITATIONS_SUBCOLLECTION,
  ORGANIZATION_REVISIONS_SUBCOLLECTION,
} from "@/organizationRecord/storagePaths";
import { forgetAgentPosting } from "@/organizations/agentPosting";
import { adminDb } from "@/services/firebaseAdmin";

export type NetworkResourceType = "organization" | "space" | "cohort";

export interface NetworkGrantIdentity {
  readonly resourceType: NetworkResourceType;
  readonly resourceId: string;
  readonly grantId: string;
  readonly ref: DocumentReference;
  readonly subjectId: string;
  readonly role: string;
  readonly status: string;
  readonly effectiveAt: string | null;
  readonly expiresAt: string | null;
  readonly revision: number | null;
}

export interface NetworkParticipantIdentity {
  readonly resourceId: string;
  readonly participantId: string;
  readonly ref: DocumentReference;
  readonly subjectId: string;
  readonly role: string;
  readonly status: string;
  readonly revision: number;
}

export interface NetworkIdentityDeletionPlan {
  readonly subjectId: string;
  readonly checkedAt: string;
  readonly grants: readonly NetworkGrantIdentity[];
  readonly participants: readonly NetworkParticipantIdentity[];
}

export interface NetworkIdentityDeletionStore {
  listGrants(subjectId: string): Promise<readonly NetworkGrantIdentity[]>;
  listParticipants(
    subjectId: string,
  ): Promise<readonly NetworkParticipantIdentity[]>;
  listResourceGrants(
    resourceType: NetworkResourceType,
    resourceId: string,
  ): Promise<readonly NetworkGrantIdentity[]>;
  /**
   * Take the person's id off what stays on each Organization for others:
   * change-log entries they wrote and invitations they sent. Returns how many
   * change-log entries now name nobody. Safe to run again.
   */
  forgetHistory(
    subjectId: string,
    organizationIds: readonly string[],
  ): Promise<number>;
  /** Delete every grant and Cohort place the person holds, in one transaction. */
  apply(
    plan: NetworkIdentityDeletionPlan,
    at: string,
  ): Promise<NetworkIdentityDeletionResult>;
}

export interface NetworkIdentityDeletionResult {
  readonly grantsDeleted: number;
  readonly participantsDeleted: number;
  readonly aggregatesRevised: number;
}

export type NetworkIdentityDeletionBlockerCode =
  | "organization-owner-transfer-required"
  | "space-operator-transfer-required"
  | "cohort-convener-transfer-required";

export interface NetworkIdentityDeletionBlocker {
  readonly code: NetworkIdentityDeletionBlockerCode;
  readonly resourceType: NetworkResourceType;
  readonly resourceId: string;
  readonly currentRole: string;
  readonly requiredRole: "owner" | "owner-or-manager" | "convener";
}

export class NetworkIdentityDeletionOwnershipError extends Error {
  readonly code = "NETWORK_IDENTITY_TRANSFER_REQUIRED" as const;

  constructor(readonly blockers: readonly NetworkIdentityDeletionBlocker[]) {
    super("Transfer resource authority before deleting this account.");
    this.name = "NetworkIdentityDeletionOwnershipError";
  }
}

export class NetworkIdentityDeletionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "NetworkIdentityDeletionError";
  }
}

export interface NetworkAccountDeletionIntent {
  readonly uid: string;
  readonly requestedAt: string;
}

const NETWORK_ACCOUNT_DELETION_OPERATIONS =
  "networkAccountDeletionOperations" as const;
const networkAccountDeletionIntentSchema = z.object({
  uid: z.string().min(1),
  requestedAt: z.string().refine((value) => Number.isFinite(Date.parse(value))),
});

const REVISION_COLLECTION = "revisions";

function networkAccountDeletionOperationRef(uid: string, db: Firestore) {
  return db.collection(NETWORK_ACCOUNT_DELETION_OPERATIONS).doc(uid);
}

/** Preserve the first timestamp so retries create the same audit operation. */
export async function beginNetworkAccountDeletion(
  uid: string,
  now: Date | string = new Date(),
  db: Firestore = adminDb,
): Promise<NetworkAccountDeletionIntent> {
  const normalizedUid = uid.trim();
  if (!normalizedUid) {
    throw new NetworkIdentityDeletionError("A subject id is required");
  }
  const requestedAt = now instanceof Date ? now.toISOString() : now;
  if (!Number.isFinite(Date.parse(requestedAt))) {
    throw new NetworkIdentityDeletionError(
      "A valid deletion timestamp is required",
    );
  }
  const ref = networkAccountDeletionOperationRef(normalizedUid, db);
  return db.runTransaction(async (transaction) => {
    const existing = await transaction.get(ref);
    if (existing.exists) {
      const parsed = networkAccountDeletionIntentSchema.safeParse(
        existing.data(),
      );
      if (!parsed.success || parsed.data.uid !== normalizedUid) {
        throw new NetworkIdentityDeletionError(
          "Malformed network account deletion operation",
        );
      }
      return parsed.data;
    }
    const intent = networkAccountDeletionIntentSchema.parse({
      uid: normalizedUid,
      requestedAt,
    });
    transaction.create(ref, intent);
    return intent;
  });
}

export async function getNetworkAccountDeletionIntent(
  uid: string,
  db: Firestore = adminDb,
): Promise<NetworkAccountDeletionIntent | null> {
  const normalizedUid = uid.trim();
  if (!normalizedUid) {
    return null;
  }
  const snapshot = await networkAccountDeletionOperationRef(
    normalizedUid,
    db,
  ).get();
  if (!snapshot.exists) {
    return null;
  }
  const parsed = networkAccountDeletionIntentSchema.safeParse(snapshot.data());
  if (!parsed.success || parsed.data.uid !== normalizedUid) {
    throw new NetworkIdentityDeletionError(
      "Malformed network account deletion operation",
    );
  }
  return parsed.data;
}

export async function completeNetworkAccountDeletion(
  uid: string,
  db: Firestore = adminDb,
): Promise<void> {
  const normalizedUid = uid.trim();
  if (normalizedUid) {
    await networkAccountDeletionOperationRef(normalizedUid, db).delete();
  }
}

const storedText = z.string().refine((value) => value.trim().length > 0);
const storedTime = z.union([
  z.string().refine((value) => Number.isFinite(Date.parse(value))),
  z.instanceof(Timestamp).transform((value) => value.toDate().toISOString()),
]);
const storedRevision = z.number().int().nonnegative();

const storedGrantSchema = z.looseObject({
  subjectId: storedText,
  role: storedText,
  status: storedText,
  effectiveAt: storedTime,
  expiresAt: storedTime.nullish().transform((value) => value ?? null),
  revision: storedRevision.nullable().catch(null),
});
const storedParticipantSchema = z.object({
  subjectId: storedText,
  role: storedText,
  status: storedText,
  revision: storedRevision.min(1),
  cohortId: z.string().optional(),
});
const storedResourceSchema = z.object({ revision: storedRevision });

/** A stored record that can't be read stops the deletion; it is never skipped. */
function readStored<T>(
  schema: z.ZodType<T>,
  snapshot: DocumentSnapshot,
  what: string,
): T {
  const parsed = schema.safeParse(snapshot.data());
  if (!parsed.success) {
    const fields = parsed.error.issues.map((issue) => issue.path.join("."));
    throw new NetworkIdentityDeletionError(
      `Malformed ${what} ${snapshot.ref.path}: ${fields.join(", ")}`,
    );
  }
  return parsed.data;
}

function resourceFromGrantSnapshot(
  snapshot: QueryDocumentSnapshot,
): NetworkGrantIdentity | null {
  const [collection = "", resourceId, kind] = snapshot.ref.path.split("/");
  const resourceType = networkResourceTypeForCollection(collection);
  if (!resourceType || !resourceId || kind !== "grants") {
    return null;
  }
  const what = `${resourceType} grant`;
  const grant = readStored(storedGrantSchema, snapshot, what);
  if (grant[NETWORK_RESOURCES[resourceType].resourceIdField] !== resourceId) {
    throw new NetworkIdentityDeletionError(
      `Malformed ${what} ${snapshot.ref.path}: resource identity does not match its path`,
    );
  }
  return {
    resourceType,
    resourceId,
    grantId: snapshot.id,
    ref: snapshot.ref,
    subjectId: grant.subjectId,
    role: grant.role,
    status: grant.status,
    effectiveAt: grant.effectiveAt,
    expiresAt: grant.expiresAt,
    revision: grant.revision,
  };
}

function participantFromSnapshot(
  snapshot: QueryDocumentSnapshot,
): NetworkParticipantIdentity | null {
  const [collection, resourceId, kind] = snapshot.ref.path.split("/");
  if (
    collection !== NETWORK_RESOURCES.cohort.collection ||
    !resourceId ||
    kind !== "participants"
  ) {
    return null;
  }
  const participant = readStored(
    storedParticipantSchema,
    snapshot,
    "Cohort participant",
  );
  if (
    participant.cohortId !== undefined &&
    participant.cohortId !== resourceId
  ) {
    throw new NetworkIdentityDeletionError(
      `Malformed Cohort participant ${snapshot.ref.path}: cohort identity does not match its path`,
    );
  }
  return {
    resourceId,
    participantId: snapshot.id,
    ref: snapshot.ref,
    subjectId: participant.subjectId,
    role: participant.role,
    status: participant.status,
    revision: participant.revision,
  };
}

function activeGrant(grant: NetworkGrantIdentity, at: string): boolean {
  const now = Date.parse(at);
  return (
    grant.status === "active" &&
    (!grant.effectiveAt || Date.parse(grant.effectiveAt) <= now) &&
    (!grant.expiresAt || Date.parse(grant.expiresAt) > now)
  );
}

function authorityRole(type: NetworkResourceType, role: string): boolean {
  if (type === "organization") {
    return role === "owner";
  }
  if (type === "space") {
    return role === "owner" || role === "manager";
  }
  return role === "convener";
}

function blockerFor(
  grant: NetworkGrantIdentity,
): NetworkIdentityDeletionBlocker {
  if (grant.resourceType === "organization") {
    return {
      code: "organization-owner-transfer-required",
      resourceType: grant.resourceType,
      resourceId: grant.resourceId,
      currentRole: grant.role,
      requiredRole: "owner",
    };
  }
  if (grant.resourceType === "space") {
    return {
      code: "space-operator-transfer-required",
      resourceType: grant.resourceType,
      resourceId: grant.resourceId,
      currentRole: grant.role,
      requiredRole: "owner-or-manager",
    };
  }
  return {
    code: "cohort-convener-transfer-required",
    resourceType: grant.resourceType,
    resourceId: grant.resourceId,
    currentRole: grant.role,
    requiredRole: "convener",
  };
}

async function blockersFor(
  subjectId: string,
  grants: readonly NetworkGrantIdentity[],
  at: string,
  store: NetworkIdentityDeletionStore,
): Promise<NetworkIdentityDeletionBlocker[]> {
  const authorityGrants = grants.filter(
    (grant) =>
      activeGrant(grant, at) && authorityRole(grant.resourceType, grant.role),
  );
  const blockers = await Promise.all(
    authorityGrants.map(async (grant) => {
      const resourceGrants = await store.listResourceGrants(
        grant.resourceType,
        grant.resourceId,
      );
      const remainingAuthorities = new Set(
        resourceGrants
          .filter(
            (candidate) =>
              candidate.subjectId !== subjectId &&
              activeGrant(candidate, at) &&
              authorityRole(candidate.resourceType, candidate.role),
          )
          .map((candidate) => candidate.subjectId),
      );
      return remainingAuthorities.size === 0 ? blockerFor(grant) : null;
    }),
  );
  const deduplicated = new Map<string, NetworkIdentityDeletionBlocker>();
  for (const blocker of blockers) {
    if (blocker) {
      deduplicated.set(
        `${blocker.resourceType}:${blocker.resourceId}`,
        blocker,
      );
    }
  }
  return [...deduplicated.values()];
}

export async function preflightNetworkIdentityDeletion(
  subjectId: string,
  options: {
    readonly store?: NetworkIdentityDeletionStore;
    readonly now?: Date | string;
  } = {},
): Promise<NetworkIdentityDeletionPlan> {
  const normalizedSubjectId = subjectId.trim();
  if (!normalizedSubjectId) {
    throw new NetworkIdentityDeletionError("A subject id is required");
  }
  const checkedAt =
    options.now instanceof Date
      ? options.now.toISOString()
      : (options.now ?? new Date().toISOString());
  if (!Number.isFinite(Date.parse(checkedAt))) {
    throw new NetworkIdentityDeletionError(
      "A valid deletion timestamp is required",
    );
  }
  const store = options.store ?? firestoreNetworkIdentityDeletionStore;
  const [grants, participants] = await Promise.all([
    store.listGrants(normalizedSubjectId),
    store.listParticipants(normalizedSubjectId),
  ]);
  if (
    grants.some((grant) => grant.subjectId !== normalizedSubjectId) ||
    participants.some(
      (participant) => participant.subjectId !== normalizedSubjectId,
    )
  ) {
    throw new NetworkIdentityDeletionError(
      "Network identity query returned a different subject",
    );
  }
  const blockers = await blockersFor(
    normalizedSubjectId,
    grants,
    checkedAt,
    store,
  );
  if (blockers.length > 0) {
    throw new NetworkIdentityDeletionOwnershipError(blockers);
  }
  return {
    subjectId: normalizedSubjectId,
    checkedAt,
    grants,
    participants,
  };
}

/**
 * Who a change-log entry written for a deleted account names: nobody. The
 * entry says an account was deleted and when, never which one: no id and no
 * hash of one, and the entry's own id is random.
 */
export const DELETED_ACCOUNT_ACTOR = "deleted-account" as const;

function operationId(): string {
  return `account-deletion-${randomUUID()}`;
}

function resourceKey(type: NetworkResourceType, id: string): string {
  return `${type}:${id}`;
}

function parentRef(
  type: NetworkResourceType,
  id: string,
  db: Firestore,
): DocumentReference {
  return db.collection(NETWORK_RESOURCES[type].collection).doc(id);
}

function grantsFromQuery(snapshot: QuerySnapshot): NetworkGrantIdentity[] {
  return snapshot.docs.flatMap((document) => {
    const grant = resourceFromGrantSnapshot(document);
    return grant ? [grant] : [];
  });
}

/** Whether removing the subject would leave this resource with no authority. */
function blockerAmong(
  currentGrants: readonly NetworkGrantIdentity[],
  subjectId: string,
  at: string,
): NetworkIdentityDeletionBlocker | null {
  const deletingAuthority = currentGrants.find(
    (candidate) =>
      candidate.subjectId === subjectId &&
      activeGrant(candidate, at) &&
      authorityRole(candidate.resourceType, candidate.role),
  );
  if (!deletingAuthority) {
    return null;
  }
  const remaining = currentGrants.some(
    (candidate) =>
      candidate.subjectId !== subjectId &&
      activeGrant(candidate, at) &&
      authorityRole(candidate.resourceType, candidate.role),
  );
  return remaining ? null : blockerFor(deletingAuthority);
}

function revisionDocument(
  type: NetworkResourceType,
  resourceId: string,
  revision: number,
  id: string,
  at: string,
  changedFields: readonly string[],
) {
  const entry = {
    schemaVersion: 1,
    id,
    reason: "An account was deleted; its access was removed",
    requestId: id,
  };
  if (type === "organization") {
    return {
      ...entry,
      organizationId: resourceId,
      aggregateRevision: revision,
      actorId: DELETED_ACCOUNT_ACTOR,
      changedFields: [...changedFields],
      sourceReferences: [],
      occurredAt: at,
    };
  }
  if (type === "space") {
    return {
      ...entry,
      spaceId: resourceId,
      revision,
      actor: {
        kind: "person",
        id: DELETED_ACCOUNT_ACTOR,
        label: "Deleted account",
      },
      changedFields: [...changedFields],
      sourceIds: [],
      createdAt: at,
    };
  }
  return {
    ...entry,
    aggregateType: "cohort",
    aggregateId: resourceId,
    aggregateRevision: revision,
    actorSubjectId: DELETED_ACCOUNT_ACTOR,
    changedFieldNames: [...changedFields],
    sourceReferences: [],
    createdAt: at,
  };
}

/** Writes in one batch, 400 at a time. */
async function commitInChunks(
  db: Firestore,
  writes: ReadonlyArray<(batch: WriteBatch) => void>,
): Promise<void> {
  for (let start = 0; start < writes.length; start += 400) {
    const batch = db.batch();
    for (const write of writes.slice(start, start + 400)) {
      write(batch);
    }
    await batch.commit();
  }
}

export function createFirestoreNetworkIdentityDeletionStore(
  db: Firestore = adminDb,
): NetworkIdentityDeletionStore {
  return {
    async listGrants(subjectId) {
      const snapshot = await db
        .collectionGroup("grants")
        .where("subjectId", "==", subjectId)
        .get();
      return snapshot.docs.flatMap((document) => {
        const identity = resourceFromGrantSnapshot(document);
        return identity ? [identity] : [];
      });
    },

    async listParticipants(subjectId) {
      const snapshot = await db
        .collectionGroup("participants")
        .where("subjectId", "==", subjectId)
        .get();
      return snapshot.docs.flatMap((document) => {
        const identity = participantFromSnapshot(document);
        return identity ? [identity] : [];
      });
    },

    async listResourceGrants(resourceType, resourceId) {
      const snapshot = await parentRef(resourceType, resourceId, db)
        .collection("grants")
        .get();
      return grantsFromQuery(snapshot);
    },

    async forgetHistory(subjectId, organizationIds) {
      // On each Organization the person had access to, the change log and
      // the invitations they sent stay for the people still there, without
      // them; an invitation they accepted goes.
      let entriesAnonymized = 0;
      const writes: Array<(batch: WriteBatch) => void> = [];
      for (const organizationId of new Set(organizationIds)) {
        const organization = parentRef("organization", organizationId, db);
        const [revisions, sent, accepted] = await Promise.all([
          organization
            .collection(ORGANIZATION_REVISIONS_SUBCOLLECTION)
            .where("actorId", "==", subjectId)
            .get(),
          organization
            .collection(ORGANIZATION_INVITATIONS_SUBCOLLECTION)
            .where("inviterId", "==", subjectId)
            .get(),
          organization
            .collection(ORGANIZATION_INVITATIONS_SUBCOLLECTION)
            .where("acceptedSubjectId", "==", subjectId)
            .get(),
        ]);
        for (const document of revisions.docs) {
          writes.push((batch) =>
            batch.update(document.ref, { actorId: DELETED_ACCOUNT_ACTOR }),
          );
        }
        const acceptedPaths = new Set(
          accepted.docs.map((document) => document.ref.path),
        );
        for (const document of sent.docs) {
          if (!acceptedPaths.has(document.ref.path)) {
            writes.push((batch) =>
              batch.update(document.ref, { inviterId: DELETED_ACCOUNT_ACTOR }),
            );
          }
        }
        for (const document of accepted.docs) {
          writes.push((batch) => batch.delete(document.ref));
        }
        entriesAnonymized += revisions.docs.length;
      }
      await commitInChunks(db, writes);
      await forgetAgentPosting(db, subjectId, organizationIds);
      return entriesAnonymized;
    },

    async apply(plan, at) {
      // One id per run; it names the run, never the person.
      const id = operationId();
      return db.runTransaction(async (transaction) => {
        // Re-discover the subject identities inside the transaction. A grant
        // created after the read-only preflight must be included or make this
        // serializable transaction retry; it may never survive Auth deletion.
        const [grantQuery, participantQuery] = await Promise.all([
          transaction.get(
            db
              .collectionGroup("grants")
              .where("subjectId", "==", plan.subjectId),
          ),
          transaction.get(
            db
              .collectionGroup("participants")
              .where("subjectId", "==", plan.subjectId),
          ),
        ]);
        const subjectGrants = grantsFromQuery(grantQuery);
        const subjectParticipants = participantQuery.docs.flatMap(
          (document) => {
            const identity = participantFromSnapshot(document);
            return identity ? [identity] : [];
          },
        );

        // Firestore may retry this callback, so every derived value lives here.
        const resources = new Map<
          string,
          {
            type: NetworkResourceType;
            id: string;
            grants: NetworkGrantIdentity[];
            participants: NetworkParticipantIdentity[];
          }
        >();
        const groupFor = (type: NetworkResourceType, resourceId: string) => {
          const key = resourceKey(type, resourceId);
          const group = resources.get(key) ?? {
            type,
            id: resourceId,
            grants: [],
            participants: [],
          };
          resources.set(key, group);
          return group;
        };
        for (const grant of subjectGrants) {
          groupFor(grant.resourceType, grant.resourceId).grants.push(grant);
        }
        for (const participant of subjectParticipants) {
          groupFor("cohort", participant.resourceId).participants.push(
            participant,
          );
        }

        const groups = [...resources.values()];
        const [parentSnapshots, resourceGrantSnapshots] = await Promise.all([
          Promise.all(
            groups.map((group) =>
              transaction.get(parentRef(group.type, group.id, db)),
            ),
          ),
          Promise.all(
            groups.map((group) =>
              transaction.get(
                parentRef(group.type, group.id, db).collection("grants"),
              ),
            ),
          ),
        ]);
        const blockers = resourceGrantSnapshots.flatMap((snapshot) => {
          const blocker = blockerAmong(
            grantsFromQuery(snapshot),
            plan.subjectId,
            at,
          );
          return blocker ? [blocker] : [];
        });
        if (blockers.length > 0) {
          throw new NetworkIdentityDeletionOwnershipError(blockers);
        }

        // Grants the person issued to others stay with those people, without
        // the person's id on them.
        const issuedRefs = resourceGrantSnapshots.flatMap((snapshot) =>
          snapshot.docs.filter(
            (document) =>
              document.get("subjectId") !== plan.subjectId &&
              document.get("issuerId") === plan.subjectId,
          ),
        );
        const grantsDeleted = subjectGrants.length;
        const participantsDeleted = subjectParticipants.length;
        if (
          groups.length * 2 +
            grantsDeleted +
            participantsDeleted +
            issuedRefs.length >
          450
        ) {
          throw new NetworkIdentityDeletionError(
            "Account has too many network identities for one safe transaction",
          );
        }

        groups.forEach((group, index) => {
          const parentSnapshot = parentSnapshots[index];
          if (!parentSnapshot?.exists) {
            throw new NetworkIdentityDeletionError(
              `Shared ${group.type} disappeared before account deletion`,
            );
          }
          const nextRevision =
            readStored(storedResourceSchema, parentSnapshot, group.type)
              .revision + 1;
          for (const grant of group.grants) {
            transaction.delete(grant.ref);
          }
          for (const participant of group.participants) {
            transaction.delete(participant.ref);
          }
          const changedFields = [
            ...(group.grants.length > 0
              ? [group.type === "cohort" ? "grant" : "grants"]
              : []),
            ...(group.participants.length > 0 ? ["participant"] : []),
          ];
          transaction.update(parentSnapshot.ref, {
            updatedAt: at,
            revision: nextRevision,
          });
          transaction.create(
            parentSnapshot.ref.collection(REVISION_COLLECTION).doc(id),
            revisionDocument(
              group.type,
              group.id,
              nextRevision,
              id,
              at,
              changedFields,
            ),
          );
        });
        for (const document of issuedRefs) {
          transaction.update(document.ref, {
            issuerId: DELETED_ACCOUNT_ACTOR,
          });
        }

        return {
          grantsDeleted,
          participantsDeleted,
          aggregatesRevised: groups.length,
        };
      });
    },
  };
}

export const firestoreNetworkIdentityDeletionStore =
  createFirestoreNetworkIdentityDeletionStore();

/**
 * The account's access to Organizations (and the retired Spaces and Cohorts)
 * goes: every grant and Cohort place is deleted, not marked revoked, and what
 * stays on a resource for others no longer names the person.
 */
export async function revokeAndLeaveNetworkIdentities(
  subjectId: string,
  options: {
    readonly store?: NetworkIdentityDeletionStore;
    readonly now?: Date | string;
    readonly plan?: NetworkIdentityDeletionPlan;
  } = {},
): Promise<NetworkIdentityDeletionResult & { entriesAnonymized: number }> {
  const store = options.store ?? firestoreNetworkIdentityDeletionStore;
  const plan =
    options.plan ??
    (await preflightNetworkIdentityDeletion(subjectId, {
      store,
      now: options.now,
    }));
  if (plan.subjectId !== subjectId.trim()) {
    throw new NetworkIdentityDeletionError(
      "Deletion plan belongs to a different subject",
    );
  }
  const at =
    options.now instanceof Date
      ? options.now.toISOString()
      : (options.now ?? plan.checkedAt);
  // History first: the grants it is found through are still there, so a
  // retry after a later failure finds the same Organizations again.
  const entriesAnonymized = await store.forgetHistory(
    plan.subjectId,
    plan.grants
      .filter((grant) => grant.resourceType === "organization")
      .map((grant) => grant.resourceId),
  );
  const result = await store.apply(plan, at);
  // Removed operator grants can unpublish Spaces; refresh public reads.
  invalidatePublicReadModel();
  return { ...result, entriesAnonymized };
}
