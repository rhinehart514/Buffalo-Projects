import "server-only";

import { createHash } from "node:crypto";

import {
  type DocumentReference,
  type DocumentSnapshot,
  type Firestore,
  type QueryDocumentSnapshot,
  type QuerySnapshot,
  type Transaction,
} from "firebase-admin/firestore";
import { z } from "zod";

import { invalidatePublicReadModel } from "@/lib/publicReadCache";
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
  apply(
    plan: NetworkIdentityDeletionPlan,
    at: string,
  ): Promise<NetworkIdentityDeletionResult>;
}

export interface NetworkIdentityDeletionResult {
  readonly grantsRevoked: number;
  readonly participantsLeft: number;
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

const RESOURCE_COLLECTIONS: Readonly<Record<string, NetworkResourceType>> = {
  organizationsV2: "organization",
  spacesV2: "space",
  cohortsV2: "cohort",
};

const COLLECTION_FOR_RESOURCE: Readonly<Record<NetworkResourceType, string>> = {
  organization: "organizationsV2",
  space: "spacesV2",
  cohort: "cohortsV2",
};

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

// oxlint-disable-next-line anti-slop/no-unknown-parameters -- This guard narrows raw persisted data before deletion decisions.
function nonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

// oxlint-disable-next-line anti-slop/no-unknown-parameters -- This normalizer validates a raw persisted revision value.
function revisionValue(value: unknown, minimum = 0): number | null {
  return typeof value === "number" &&
    Number.isInteger(value) &&
    value >= minimum
    ? value
    : null;
}

// oxlint-disable-next-line anti-slop/no-unknown-parameters -- This normalizer validates a raw persisted timestamp.
function timestampValue(value: unknown): string | null {
  if (typeof value === "string" && Number.isFinite(Date.parse(value))) {
    return value;
  }
  if (
    typeof value === "object" &&
    value !== null &&
    "toDate" in value &&
    typeof (value as { toDate?: unknown }).toDate === "function"
  ) {
    const date = (value as { toDate: () => Date }).toDate();
    return Number.isFinite(date.getTime()) ? date.toISOString() : null;
  }
  return null;
}

function grantTimestamp(
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- This normalizer validates a raw persisted grant timestamp.
  value: unknown,
  field: "effectiveAt" | "expiresAt",
  path: string,
): string | null {
  if (value === undefined || value === null) {
    if (field === "effectiveAt") {
      throw new NetworkIdentityDeletionError(
        `Malformed grant ${path}: effectiveAt is required`,
      );
    }
    return null;
  }
  const timestamp = timestampValue(value);
  if (!timestamp) {
    throw new NetworkIdentityDeletionError(
      `Malformed grant ${path}: ${field} must be a timestamp`,
    );
  }
  return timestamp;
}

function resourceFromGrantSnapshot(
  snapshot: QueryDocumentSnapshot,
): NetworkGrantIdentity | null {
  const segments = snapshot.ref.path.split("/");
  const resourceType = RESOURCE_COLLECTIONS[segments[0] ?? ""];
  const resourceId = segments[1];
  if (!resourceType || !resourceId || segments[2] !== "grants") {
    return null;
  }
  const data = snapshot.data() as Record<string, unknown>;
  const subjectId = data["subjectId"];
  const role = data["role"];
  const status = data["status"];
  if (
    !nonEmptyString(subjectId) ||
    !nonEmptyString(role) ||
    !nonEmptyString(status)
  ) {
    throw new NetworkIdentityDeletionError(
      `Malformed ${resourceType} grant ${snapshot.ref.path}`,
    );
  }
  const storedResourceId =
    resourceType === "organization"
      ? data["organizationId"]
      : resourceType === "space"
        ? data["spaceId"]
        : data["resourceId"];
  if (storedResourceId !== resourceId) {
    throw new NetworkIdentityDeletionError(
      `Malformed ${resourceType} grant ${snapshot.ref.path}: resource identity does not match its path`,
    );
  }
  return {
    resourceType,
    resourceId,
    grantId: snapshot.id,
    ref: snapshot.ref,
    subjectId,
    role,
    status,
    effectiveAt: grantTimestamp(
      data["effectiveAt"],
      "effectiveAt",
      snapshot.ref.path,
    ),
    expiresAt: grantTimestamp(
      data["expiresAt"],
      "expiresAt",
      snapshot.ref.path,
    ),
    revision: revisionValue(data["revision"]),
  };
}

function participantFromSnapshot(
  snapshot: QueryDocumentSnapshot,
): NetworkParticipantIdentity | null {
  const segments = snapshot.ref.path.split("/");
  const resourceId = segments[1];
  if (
    segments[0] !== "cohortsV2" ||
    !resourceId ||
    segments[2] !== "participants"
  ) {
    return null;
  }
  const data = snapshot.data() as Record<string, unknown>;
  const subjectId = data["subjectId"];
  const role = data["role"];
  const status = data["status"];
  const revision = revisionValue(data["revision"], 1);
  if (
    !nonEmptyString(subjectId) ||
    !nonEmptyString(role) ||
    !nonEmptyString(status) ||
    revision === null
  ) {
    throw new NetworkIdentityDeletionError(
      `Malformed Cohort participant ${snapshot.ref.path}`,
    );
  }
  if (data["cohortId"] !== undefined && data["cohortId"] !== resourceId) {
    throw new NetworkIdentityDeletionError(
      `Malformed Cohort participant ${snapshot.ref.path}: cohort identity does not match its path`,
    );
  }
  return {
    resourceId,
    participantId: snapshot.id,
    ref: snapshot.ref,
    subjectId,
    role,
    status,
    revision,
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

function operationId(subjectId: string): string {
  return `account-deletion-${createHash("sha256")
    .update(subjectId)
    .digest("hex")
    .slice(0, 32)}`;
}

function actorId(subjectId: string): string {
  return `deleted-subject:${createHash("sha256")
    .update(subjectId)
    .digest("hex")
    .slice(0, 32)}`;
}

function resourceKey(type: NetworkResourceType, id: string): string {
  return `${type}:${id}`;
}

function parentRef(
  type: NetworkResourceType,
  id: string,
  db: Firestore,
): DocumentReference {
  return db.collection(COLLECTION_FOR_RESOURCE[type]).doc(id);
}

function grantsFromQuery(snapshot: QuerySnapshot): NetworkGrantIdentity[] {
  return snapshot.docs.flatMap((document) => {
    const grant = resourceFromGrantSnapshot(document);
    return grant ? [grant] : [];
  });
}

async function transactionBlockers(
  transaction: Transaction,
  subjectId: string,
  subjectGrants: readonly NetworkGrantIdentity[],
  at: string,
  db: Firestore,
): Promise<NetworkIdentityDeletionBlocker[]> {
  const resources = new Map<
    string,
    { type: NetworkResourceType; id: string }
  >();
  for (const grant of subjectGrants) {
    resources.set(resourceKey(grant.resourceType, grant.resourceId), {
      type: grant.resourceType,
      id: grant.resourceId,
    });
  }
  const snapshots = await Promise.all(
    [...resources.values()].map((resource) =>
      transaction.get(
        parentRef(resource.type, resource.id, db).collection("grants"),
      ),
    ),
  );
  const blockers: NetworkIdentityDeletionBlocker[] = [];
  for (const snapshot of snapshots) {
    if (!snapshot) {
      throw new NetworkIdentityDeletionError(
        "Grant preflight did not complete",
      );
    }
    const currentGrants = grantsFromQuery(snapshot);
    const deletingAuthority = currentGrants.find(
      (candidate) =>
        candidate.subjectId === subjectId &&
        activeGrant(candidate, at) &&
        authorityRole(candidate.resourceType, candidate.role),
    );
    if (!deletingAuthority) {
      continue;
    }
    const remaining = new Set(
      currentGrants
        .filter(
          (candidate) =>
            candidate.subjectId !== subjectId &&
            activeGrant(candidate, at) &&
            authorityRole(candidate.resourceType, candidate.role),
        )
        .map((candidate) => candidate.subjectId),
    );
    if (remaining.size === 0) {
      blockers.push(blockerFor(deletingAuthority));
    }
  }
  return blockers;
}

function revisionDocument(
  type: NetworkResourceType,
  resourceId: string,
  revision: number,
  subjectId: string,
  at: string,
  changedFields: readonly string[],
): Record<string, unknown> {
  const id = operationId(subjectId);
  const deletedActor = actorId(subjectId);
  if (type === "organization") {
    return {
      schemaVersion: 1,
      id,
      organizationId: resourceId,
      aggregateRevision: revision,
      actorId: deletedActor,
      reason: "Account deletion revoked the subject's Organization grant",
      changedFields: [...changedFields],
      requestId: id,
      sourceReferences: [],
      occurredAt: at,
    };
  }
  if (type === "space") {
    return {
      schemaVersion: 1,
      id,
      spaceId: resourceId,
      revision,
      actor: { kind: "person", id: deletedActor, label: "Deleted account" },
      reason: "Account deletion revoked the subject's Space grant",
      changedFields: [...changedFields],
      requestId: id,
      sourceIds: [],
      createdAt: at,
    };
  }
  return {
    schemaVersion: 1,
    id,
    aggregateType: "cohort",
    aggregateId: resourceId,
    aggregateRevision: revision,
    actorSubjectId: deletedActor,
    reason: "Account deletion removed the subject's Cohort access",
    changedFieldNames: [...changedFields],
    requestId: id,
    sourceReferences: [],
    createdAt: at,
  };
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

    async apply(plan, at) {
      return db.runTransaction(async (transaction) => {
        // Firestore may retry this callback. Keep all derived mutation state
        // inside the attempt so retries cannot inherit stale changes.
        const changesByResource = new Map<
          string,
          {
            type: NetworkResourceType;
            id: string;
            grantSnapshots: Array<{
              identity: NetworkGrantIdentity;
              snapshot: DocumentSnapshot;
            }>;
            participantSnapshots: Array<{
              identity: NetworkParticipantIdentity;
              snapshot: DocumentSnapshot;
            }>;
          }
        >();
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
        const currentGrants = grantQuery.docs.flatMap((document) => {
          const identity = resourceFromGrantSnapshot(document);
          return identity ? [identity] : [];
        });
        const currentParticipants = participantQuery.docs.flatMap(
          (document) => {
            const identity = participantFromSnapshot(document);
            return identity ? [identity] : [];
          },
        );
        const blockers = await transactionBlockers(
          transaction,
          plan.subjectId,
          currentGrants,
          at,
          db,
        );
        if (blockers.length > 0) {
          throw new NetworkIdentityDeletionOwnershipError(blockers);
        }

        let grantsRevoked = 0;
        let participantsLeft = 0;
        currentGrants.forEach((identity) => {
          if (identity.status !== "active") {
            return;
          }
          const key = resourceKey(identity.resourceType, identity.resourceId);
          const group = changesByResource.get(key) ?? {
            type: identity.resourceType,
            id: identity.resourceId,
            grantSnapshots: [],
            participantSnapshots: [],
          };
          const snapshot = grantQuery.docs.find(
            (document) => document.ref.path === identity.ref.path,
          );
          if (!snapshot) {
            throw new NetworkIdentityDeletionError(
              "Grant read did not complete",
            );
          }
          group.grantSnapshots.push({ identity, snapshot });
          changesByResource.set(key, group);
          grantsRevoked += 1;
        });
        currentParticipants.forEach((identity) => {
          if (identity.status !== "active" && identity.status !== "invited") {
            return;
          }
          const key = resourceKey("cohort", identity.resourceId);
          const group = changesByResource.get(key) ?? {
            type: "cohort" as const,
            id: identity.resourceId,
            grantSnapshots: [],
            participantSnapshots: [],
          };
          const snapshot = participantQuery.docs.find(
            (document) => document.ref.path === identity.ref.path,
          );
          if (!snapshot) {
            throw new NetworkIdentityDeletionError(
              "Participant read did not complete",
            );
          }
          group.participantSnapshots.push({ identity, snapshot });
          changesByResource.set(key, group);
          participantsLeft += 1;
        });

        const parentSnapshots = await Promise.all(
          [...changesByResource.values()].map((group) =>
            transaction.get(parentRef(group.type, group.id, db)),
          ),
        );
        if (
          changesByResource.size * 3 + grantsRevoked + participantsLeft >
          450
        ) {
          throw new NetworkIdentityDeletionError(
            "Account has too many network identities for one safe transaction",
          );
        }

        let parentIndex = 0;
        for (const group of changesByResource.values()) {
          const parentSnapshot = parentSnapshots[parentIndex++];
          if (!parentSnapshot?.exists) {
            throw new NetworkIdentityDeletionError(
              `Shared ${group.type} disappeared before account deletion`,
            );
          }
          const parent = parentSnapshot.data() as Record<string, unknown>;
          const parentRevision = revisionValue(parent["revision"]);
          if (parentRevision === null) {
            throw new NetworkIdentityDeletionError(
              `Shared ${group.type} has a malformed revision`,
            );
          }
          const nextRevision = parentRevision + 1;
          for (const { identity, snapshot } of group.grantSnapshots) {
            const data = snapshot.data() as Record<string, unknown>;
            const update = {
              status: "revoked",
              revokedAt: at,
              updatedAt: at,
            };
            if (identity.resourceType === "space") {
              transaction.update(identity.ref, update);
            } else {
              const grantRevision = revisionValue(data["revision"]);
              if (grantRevision === null) {
                throw new NetworkIdentityDeletionError(
                  `Grant revision is malformed: ${identity.ref.path}`,
                );
              }
              transaction.update(identity.ref, {
                ...update,
                revision: grantRevision + 1,
              });
            }
          }
          for (const { identity, snapshot } of group.participantSnapshots) {
            const data = snapshot.data() as Record<string, unknown>;
            const participantRevision = revisionValue(data["revision"], 1);
            if (participantRevision === null) {
              throw new NetworkIdentityDeletionError(
                `Participant revision is malformed: ${identity.ref.path}`,
              );
            }
            transaction.update(identity.ref, {
              status: data["status"] === "active" ? "left" : "removed",
              leftAt: at,
              updatedAt: at,
              revision: participantRevision + 1,
            });
          }
          const changedFields = [
            ...(group.grantSnapshots.length > 0
              ? [group.type === "cohort" ? "grant" : "grants"]
              : []),
            ...(group.participantSnapshots.length > 0 ? ["participant"] : []),
          ];
          transaction.update(parentSnapshot.ref, {
            updatedAt: at,
            revision: nextRevision,
          });
          const revisionRef = parentSnapshot.ref
            .collection(REVISION_COLLECTION)
            .doc(operationId(plan.subjectId));
          transaction.create(
            revisionRef,
            revisionDocument(
              group.type,
              group.id,
              nextRevision,
              plan.subjectId,
              at,
              changedFields,
            ),
          );
        }

        return {
          grantsRevoked,
          participantsLeft,
          aggregatesRevised: changesByResource.size,
        };
      });
    },
  };
}

export const firestoreNetworkIdentityDeletionStore =
  createFirestoreNetworkIdentityDeletionStore();

export async function revokeAndLeaveNetworkIdentities(
  subjectId: string,
  options: {
    readonly store?: NetworkIdentityDeletionStore;
    readonly now?: Date | string;
    readonly plan?: NetworkIdentityDeletionPlan;
  } = {},
): Promise<NetworkIdentityDeletionResult> {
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
  const result = await store.apply(plan, at);
  // Revoked operator grants can unpublish Spaces; refresh public reads.
  invalidatePublicReadModel();
  return result;
}
