import {
  FieldValue,
  type DocumentData,
  type DocumentReference,
  type Transaction,
} from "firebase-admin/firestore";

import type { BuilderAccountStatus } from "@/domain/builderStatus";
import { adminAuth, adminDb } from "@/services/firebaseAdmin";

export type BuilderAccountLifecycleErrorCode =
  | "BUILDER_NOT_FOUND"
  | "INVALID_TRANSITION";

export class BuilderAccountLifecycleError extends Error {
  constructor(
    readonly code: BuilderAccountLifecycleErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "BuilderAccountLifecycleError";
  }
}

const BUILDER_ACCOUNT_STATUSES = new Set<BuilderAccountStatus>([
  "active",
  "completed",
  "suspended",
  "deleted",
  "disabled",
  "deleting",
]);
const SUSPENDABLE_STATUSES = new Set<BuilderAccountStatus>([
  "active",
  "completed",
  "suspended",
]);
const SOFT_DELETABLE_STATUSES = new Set<BuilderAccountStatus>([
  "active",
  "completed",
  "suspended",
  "deleted",
]);

function currentStatus(data: Record<string, unknown>): BuilderAccountStatus {
  const value = data["status"];
  if (value === undefined || value === null || value === "") {
    return data["disabled"] === true ? "disabled" : "active";
  }
  if (
    typeof value !== "string" ||
    !BUILDER_ACCOUNT_STATUSES.has(value as BuilderAccountStatus)
  ) {
    throw new BuilderAccountLifecycleError(
      "INVALID_TRANSITION",
      "Builder has an invalid account status",
    );
  }
  return value as BuilderAccountStatus;
}

function invalidTransition(
  current: BuilderAccountStatus,
  requested: BuilderAccountStatus,
): BuilderAccountLifecycleError {
  return new BuilderAccountLifecycleError(
    "INVALID_TRANSITION",
    `Builder account cannot transition from ${current} to ${requested}`,
  );
}

async function readBuilderInTransaction(
  transaction: Transaction,
  uid: string,
): Promise<{
  ref: DocumentReference<DocumentData>;
  data: Record<string, unknown>;
  status: BuilderAccountStatus;
}> {
  const ref = adminDb.collection("builders").doc(uid);
  const snapshot = await transaction.get(ref);
  if (!snapshot.exists) {
    throw new BuilderAccountLifecycleError(
      "BUILDER_NOT_FOUND",
      "Builder not found",
    );
  }
  const data = snapshot.data() ?? {};
  return { ref, data, status: currentStatus(data) };
}

function isAuthUserNotFound(error: unknown): boolean {
  return (
    error !== null &&
    typeof error === "object" &&
    "code" in error &&
    (error as { code?: unknown }).code === "auth/user-not-found"
  );
}

async function disableFirebaseAuth(uid: string): Promise<void> {
  try {
    await adminAuth.updateUser(uid, { disabled: true });
  } catch (error) {
    if (isAuthUserNotFound(error)) {
      return;
    }
    throw error;
  }
  try {
    await adminAuth.revokeRefreshTokens(uid);
  } catch (error) {
    if (!isAuthUserNotFound(error)) {
      throw error;
    }
  }
}

/** Status-first suspension keeps every application/public read fail-closed. */
export async function suspendBuilderAccount(
  uid: string,
  adminUid: string,
): Promise<void> {
  await adminDb.runTransaction(async (transaction) => {
    const { ref, status } = await readBuilderInTransaction(transaction, uid);
    if (!SUSPENDABLE_STATUSES.has(status)) {
      throw invalidTransition(status, "suspended");
    }
    transaction.update(ref, {
      status: "suspended",
      ...(status === "suspended"
        ? {}
        : { suspendedAt: FieldValue.serverTimestamp() }),
      suspendedBy: adminUid,
      apiKeyHash: FieldValue.delete(),
      apiKeyExpiresAt: FieldValue.delete(),
    });
  });

  // A retry from the already-suspended state finishes either Auth operation.
  await disableFirebaseAuth(uid);
}

/**
 * Reactivation enables Auth first while the stored suspended status still
 * blocks every API. A second transaction rechecks the legal transition; if a
 * deletion won the race, compensation disables Auth again.
 */
export async function reactivateBuilderAccount(uid: string): Promise<void> {
  await adminDb.runTransaction(async (transaction) => {
    const { status } = await readBuilderInTransaction(transaction, uid);
    if (status !== "suspended") {
      throw invalidTransition(status, "active");
    }
  });

  let authEnabled = false;
  try {
    await adminAuth.updateUser(uid, { disabled: false });
    authEnabled = true;
    await adminDb.runTransaction(async (transaction) => {
      const { ref, status } = await readBuilderInTransaction(transaction, uid);
      if (status !== "suspended") {
        throw invalidTransition(status, "active");
      }
      transaction.update(ref, {
        status: "active",
        suspendedAt: FieldValue.delete(),
        suspendedBy: FieldValue.delete(),
      });
    });
  } catch (error) {
    if (authEnabled) {
      await disableFirebaseAuth(uid).catch(() => undefined);
    }
    throw error;
  }
}

/** Status-first soft deletion is safe to retry if Auth mutation later fails. */
export async function softDeleteBuilderAccount(
  uid: string,
  adminUid: string,
): Promise<void> {
  await adminDb.runTransaction(async (transaction) => {
    const { ref, status } = await readBuilderInTransaction(transaction, uid);
    if (!SOFT_DELETABLE_STATUSES.has(status)) {
      throw invalidTransition(status, "deleted");
    }
    transaction.update(ref, {
      status: "deleted",
      ...(status === "deleted"
        ? {}
        : { deletedAt: FieldValue.serverTimestamp(), deletedBy: adminUid }),
      apiKeyHash: FieldValue.delete(),
      apiKeyExpiresAt: FieldValue.delete(),
    });
  });

  await disableFirebaseAuth(uid);
}
