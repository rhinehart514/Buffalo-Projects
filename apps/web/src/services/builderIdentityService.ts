import {
  FieldValue,
  type DocumentData,
  type DocumentReference,
} from "firebase-admin/firestore";
import { z } from "zod";

import {
  builderPrivacySchema,
  type BuilderPrivacy,
} from "@/domain/builderPrivacy";
import { isBuilderAccountDisabled } from "@/domain/builderStatus";
import { suggestHandle, validateHandle } from "@/lib/handle";
import { generateShareToken } from "@/lib/privacy";
import { adminDb } from "@/services/firebaseAdmin";

export const BUILDER_HANDLE_CHANGE_LIMIT = 3;
export const BUILDER_HANDLE_CHANGE_WINDOW_DAYS = 30;

export type BuilderIdentityErrorCode =
  | "BUILDER_EXISTS"
  | "BUILDER_NOT_FOUND"
  | "BUILDER_DISABLED"
  | "HANDLE_INVALID"
  | "HANDLE_TAKEN"
  | "HANDLE_RATE_LIMITED"
  | "PROFILE_NOT_LINK_SHARED";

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
}

/**
 * The sole owner of Builder visibility transitions and profile share tokens.
 * A token exists only while link visibility is active: repeated link writes
 * preserve it, entering link creates it, and every exit revokes it.
 */
export async function changeBuilderPrivacy(
  uid: string,
  privacy: BuilderPrivacy,
): Promise<{ privacy: BuilderPrivacy; shareToken?: string }> {
  const builderRef = adminDb.collection("builders").doc(uid);

  return adminDb.runTransaction(async (tx) => {
    const snapshot = await tx.get(builderRef);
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
    const existingToken =
      typeof data?.["shareToken"] === "string" && data["shareToken"].length > 0
        ? data["shareToken"]
        : undefined;

    if (privacy === "link") {
      const shareToken = existingToken ?? generateShareToken();
      tx.update(builderRef, {
        privacy,
        shareToken,
        lastActiveAt: FieldValue.serverTimestamp(),
      });
      return { privacy, shareToken };
    }

    tx.update(builderRef, {
      privacy,
      shareToken: FieldValue.delete(),
      lastActiveAt: FieldValue.serverTimestamp(),
    });
    return { privacy };
  });
}

/** Read the owner-only publication state without rotating its bearer token. */
export async function getBuilderPrivacyState(
  uid: string,
): Promise<{ privacy: BuilderPrivacy; shareToken?: string }> {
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
  const parsedToken = z.string().min(1).safeParse(data?.["shareToken"]);
  if (privacy === "link" && parsedToken.success) {
    return { privacy, shareToken: parsedToken.data };
  }
  return { privacy };
}

/** Replace the active link-mode credential, invalidating the previous URL. */
export async function rotateBuilderShareToken(
  uid: string,
): Promise<{ privacy: "link"; shareToken: string }> {
  const builderRef = adminDb.collection("builders").doc(uid);
  return adminDb.runTransaction(async (tx) => {
    const snapshot = await tx.get(builderRef);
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
    if (data?.["privacy"] !== "link") {
      throw new BuilderIdentityError(
        "PROFILE_NOT_LINK_SHARED",
        "Profile is not link-only",
      );
    }
    const shareToken = generateShareToken();
    tx.update(builderRef, {
      shareToken,
      lastActiveAt: FieldValue.serverTimestamp(),
    });
    return { privacy: "link", shareToken };
  });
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
