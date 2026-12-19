import {
  FieldValue,
  type DocumentData,
  type DocumentReference,
} from "firebase-admin/firestore";

import {
  builderPrivacySchema,
  type BuilderPrivacy,
} from "@/domain/builderPrivacy";
import { isBuilderAccountDisabled } from "@/domain/builderStatus";
import { suggestHandle, validateHandle } from "@/lib/handle";
import { logAccountStep } from "@/ops/mcpUsage";
import { adminDb } from "@/services/firebaseAdmin";

export const BUILDER_HANDLE_CHANGE_LIMIT = 3;
export const BUILDER_HANDLE_CHANGE_WINDOW_DAYS = 30;

export type BuilderIdentityErrorCode =
  | "BUILDER_EXISTS"
  | "BUILDER_NOT_FOUND"
  | "BUILDER_DISABLED"
  | "HANDLE_INVALID"
  | "HANDLE_TAKEN"
  | "HANDLE_RATE_LIMITED";

export class BuilderIdentityError extends Error {
  constructor(
    readonly code: BuilderIdentityErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "BuilderIdentityError";
  }
}

export type BuilderHandleAvailability =
  | { available: true; handle: string }
  | { available: false; handle: string; error?: string };

/** Read-only UX check. Transactions below remain the authority at write time. */
export async function checkBuilderHandleAvailability(
  requestedHandle: string,
  currentUid?: string,
): Promise<BuilderHandleAvailability> {
  const handle = suggestHandle(requestedHandle);
  const validationError = validateHandle(handle);
  if (validationError) {
    return { available: false, handle, error: validationError };
  }

  const [handleIndexSnapshot, collisionSnapshot] = await Promise.all([
    adminDb.collection("handleIndex").doc(handle).get(),
    adminDb.collection("builders").where("handle", "==", handle).limit(2).get(),
  ]);
  const indexData: unknown = handleIndexSnapshot.data();
  const indexedUid =
    indexData && typeof indexData === "object" && "uid" in indexData
      ? (indexData as { uid?: unknown }).uid
      : undefined;
  const indexTaken = handleIndexSnapshot.exists && indexedUid !== currentUid;
  const legacyTaken = collisionSnapshot.docs.some(
    (document) => document.id !== currentUid,
  );
  return indexTaken || legacyTaken
    ? { available: false, handle }
    : { available: true, handle };
}

/** Atomically create a Builder and reserve its public handle. */
export async function createBuilderWithReservedHandle(
  uid: string,
  requestedHandle: string,
  builder: Record<string, unknown>,
  relatedUpdate?: {
    ref: DocumentReference<DocumentData>;
    data: DocumentData;
  },
): Promise<void> {
  const handle = suggestHandle(requestedHandle);
  const validationError = validateHandle(handle);
  if (validationError) {
    throw new BuilderIdentityError("HANDLE_INVALID", validationError);
  }

  const builderRef = adminDb.collection("builders").doc(uid);
  const handleIndexRef = adminDb.collection("handleIndex").doc(handle);
  const collisionQuery = adminDb
    .collection("builders")
    .where("handle", "==", handle)
    .limit(1);

  await adminDb.runTransaction(async (tx) => {
    const [builderSnapshot, handleIndexSnapshot, collisionSnapshot] =
      await Promise.all([
        tx.get(builderRef),
        tx.get(handleIndexRef),
        tx.get(collisionQuery),
      ]);

    if (builderSnapshot.exists) {
      throw new BuilderIdentityError(
        "BUILDER_EXISTS",
        "Builder profile already exists",
      );
    }
    if (handleIndexSnapshot.exists || !collisionSnapshot.empty) {
      throw new BuilderIdentityError("HANDLE_TAKEN", "Handle is already taken");
    }

    tx.create(builderRef, {
      ...builder,
      handle,
      createdAt: FieldValue.serverTimestamp(),
      lastActiveAt: FieldValue.serverTimestamp(),
    });
    tx.create(handleIndexRef, {
      uid,
      claimedAt: FieldValue.serverTimestamp(),
    });
    if (relatedUpdate) {
      tx.update(relatedUpdate.ref, relatedUpdate.data);
    }
  });
  // Every sign-in door makes its account here: one step line, no name.
  logAccountStep("created", uid);
}

/**
 * Clear an older page choice. Nothing about a builder is public (12/8), so the
 * only visibility write left is back to private: it stores `privacy:
 * "private"` and revokes any profile share token an older version minted.
 * Stored "link" or "public" values are read harmlessly and change nothing.
 */
export async function clearBuilderPublication(
  uid: string,
): Promise<{ privacy: "private" }> {
  const builderRef = adminDb.collection("builders").doc(uid);

  return adminDb.runTransaction(async (tx) => {
    const snapshot = await tx.get(builderRef);
    if (!snapshot.exists) {
      throw new BuilderIdentityError(
        "BUILDER_NOT_FOUND",
        "Builder profile not found",
      );
    }
    if (isBuilderAccountDisabled(snapshot.data() ?? {})) {
      throw new BuilderIdentityError(
        "BUILDER_DISABLED",
        "Builder is not available for writes",
      );
    }
    tx.update(builderRef, {
      privacy: "private",
      shareToken: FieldValue.delete(),
      lastActiveAt: FieldValue.serverTimestamp(),
    });
    return { privacy: "private" };
  });
}

/** Read the owner's stored page choice. No share token ever leaves here. */
export async function getBuilderPrivacyState(
  uid: string,
): Promise<{ privacy: BuilderPrivacy }> {
  const snapshot = await adminDb.collection("builders").doc(uid).get();
  if (!snapshot.exists) {
    throw new BuilderIdentityError(
      "BUILDER_NOT_FOUND",
      "Builder profile not found",
    );
  }
  const data = snapshot.data();
  if (isBuilderAccountDisabled(data ?? {})) {
    throw new BuilderIdentityError(
      "BUILDER_DISABLED",
      "Builder is not available for writes",
    );
  }
  const parsedPrivacy = builderPrivacySchema.safeParse(data?.["privacy"]);
  const privacy = parsedPrivacy.success
    ? parsedPrivacy.data
    : data?.["profilePublic"] === true
      ? "public"
      : "private";
  return { privacy };
}

/**
 * The sole owner of post-creation Builder handle changes. It reserves the
 * canonical index, checks legacy Builder rows that predate that index, records
 * history, and enforces the rolling limit in the same transaction.
 */
export async function changeBuilderHandle(
  uid: string,
  requestedHandle: string,
): Promise<{ handle: string }> {
  const handle = suggestHandle(requestedHandle);
  const validationError = validateHandle(handle);
  if (validationError) {
    throw new BuilderIdentityError("HANDLE_INVALID", validationError);
  }

  const builderRef = adminDb.collection("builders").doc(uid);
  const handleIndexRef = adminDb.collection("handleIndex").doc(handle);
  const historyRef = builderRef.collection("handleHistory").doc();
  const windowStart = new Date();
  windowStart.setDate(
    windowStart.getDate() - BUILDER_HANDLE_CHANGE_WINDOW_DAYS,
  );
  const recentHistoryQuery = builderRef
    .collection("handleHistory")
    .where("changedAt", ">=", windowStart);
  const legacyCollisionQuery = adminDb
    .collection("builders")
    .where("handle", "==", handle)
    .limit(2);

  return adminDb.runTransaction(async (tx) => {
    const builderSnapshot = await tx.get(builderRef);
    if (!builderSnapshot.exists) {
      throw new BuilderIdentityError(
        "BUILDER_NOT_FOUND",
        "Builder profile not found",
      );
    }

    const builder = builderSnapshot.data();
    if (isBuilderAccountDisabled(builder ?? {})) {
      throw new BuilderIdentityError(
        "BUILDER_DISABLED",
        "Builder is not available for writes",
      );
    }
    const oldHandle =
      typeof builder?.["handle"] === "string" && builder["handle"].length > 0
        ? builder["handle"]
        : undefined;
    if (handle === oldHandle) {
      return { handle };
    }

    const oldHandleIndexRef = oldHandle
      ? adminDb.collection("handleIndex").doc(oldHandle)
      : null;
    const [handleIndexSnapshot, collisionSnapshot, historySnapshot, oldIndex] =
      await Promise.all([
        tx.get(handleIndexRef),
        tx.get(legacyCollisionQuery),
        tx.get(recentHistoryQuery),
        oldHandleIndexRef ? tx.get(oldHandleIndexRef) : Promise.resolve(null),
      ]);

    const indexData: unknown = handleIndexSnapshot.data();
    const indexedUid =
      indexData && typeof indexData === "object" && "uid" in indexData
        ? (indexData as { uid?: unknown }).uid
        : undefined;
    const legacyCollision = collisionSnapshot.docs.some(
      (document) => document.id !== uid,
    );
    if ((handleIndexSnapshot.exists && indexedUid !== uid) || legacyCollision) {
      throw new BuilderIdentityError("HANDLE_TAKEN", "Handle is already taken");
    }

    if (historySnapshot.size >= BUILDER_HANDLE_CHANGE_LIMIT) {
      throw new BuilderIdentityError(
        "HANDLE_RATE_LIMITED",
        `Handle can only be changed ${BUILDER_HANDLE_CHANGE_LIMIT} times per ${BUILDER_HANDLE_CHANGE_WINDOW_DAYS} days`,
      );
    }

    tx.set(handleIndexRef, {
      uid,
      claimedAt: FieldValue.serverTimestamp(),
    });
    // Retire the previous handle instead of releasing it. Old links, shares,
    // and agent records keep pointing at this Builder (and redirect to the new
    // handle) rather than becoming claimable by someone else. The owner can
    // reclaim it; account deletion frees it with the rest of the uid's index.
    if (oldHandleIndexRef) {
      if (!oldIndex?.exists) {
        tx.set(oldHandleIndexRef, {
          uid,
          claimedAt: FieldValue.serverTimestamp(),
          retiredAt: FieldValue.serverTimestamp(),
        });
      } else if (oldIndex.data()?.["uid"] === uid) {
        tx.set(
          oldHandleIndexRef,
          { retiredAt: FieldValue.serverTimestamp() },
          { merge: true },
        );
      }
    }
    tx.update(builderRef, {
      handle,
      handleUpdatedAt: FieldValue.serverTimestamp(),
      lastActiveAt: FieldValue.serverTimestamp(),
    });
    tx.set(historyRef, {
      oldHandle: oldHandle ?? null,
      newHandle: handle,
      changedAt: FieldValue.serverTimestamp(),
    });

    return { handle };
  });
}

/** Keep the Builder-owned product email aligned after Firebase Auth accepts it. */
export async function syncBuilderEmailFromAuth(
  uid: string,
  email: string,
): Promise<void> {
  const builderRef = adminDb.collection("builders").doc(uid);
  await adminDb.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(builderRef);
    if (!snapshot.exists) {
      return;
    }
    if (isBuilderAccountDisabled(snapshot.data() ?? {})) {
      throw new BuilderIdentityError(
        "BUILDER_DISABLED",
        "Builder is not available for writes",
      );
    }
    transaction.update(builderRef, {
      email,
      lastActiveAt: FieldValue.serverTimestamp(),
    });
  });
}
