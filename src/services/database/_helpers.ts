/**
 * Shared internal helpers for the database service modules.
 * Not exported from the barrel — these are implementation details.
 */

import { Timestamp } from "firebase/firestore";
import type { DocumentSnapshot } from "firebase/firestore";

import type { Workspace, ProjectDocumentKind } from "../../types";
import { isOfflineFirebaseError } from "../../utils/firebaseErrors";
import { logger } from "../../utils/logger";
import { db, auth } from "../firebase";

export type { DocumentSnapshot };

export interface FirebaseWorkspace
  extends Omit<Workspace, "createdAt" | "lastModified"> {
  createdAt: Timestamp;
  lastModified: Timestamp;
  ownerId: string;
  collaborators?: string[];
}

export function hasWorkspaceAccess(workspace: FirebaseWorkspace): boolean {
  const authInstance = auth;
  const currentUserId = authInstance?.currentUser?.uid;

  if (!currentUserId) {
    return workspace.isPublic || false;
  }

  return Boolean(
    workspace.ownerId === currentUserId ||
      workspace.isPublic ||
      (workspace.collaborators &&
        workspace.collaborators.includes(currentUserId)),
  );
}

export function cleanDataForFirebase<T>(obj: T): T {
  if (obj === undefined || obj === null) {
    return obj;
  }

  if (typeof obj !== "object") {
    return obj;
  }

  if (obj instanceof Date || obj instanceof Timestamp) {
    return obj;
  }

  if (Array.isArray(obj)) {
    const cleanedArray = obj
      .map((item) => cleanDataForFirebase(item) as unknown)
      .filter(
        (item): item is Exclude<typeof item, undefined> => item !== undefined,
      );

    return cleanedArray as unknown as T;
  }

  const cleanedObject = Object.entries(obj as Record<string, unknown>).reduce<
    Record<string, unknown>
  >((acc, [key, value]) => {
    if (value !== undefined) {
      acc[key] = cleanDataForFirebase(value);
    }
    return acc;
  }, {});

  return cleanedObject as unknown as T;
}

export function convertFirebaseWorkspace(
  firebaseWorkspace: FirebaseWorkspace,
): Workspace {
  const cloned: Workspace = {
    ...firebaseWorkspace,
    createdAt: firebaseWorkspace.createdAt.toDate().toISOString(),
    lastModified: firebaseWorkspace.lastModified.toDate().toISOString(),
  } as unknown as Workspace;

  const publishedAtValue = (
    firebaseWorkspace as unknown as {
      publishedAt?: Timestamp | number | string | null;
    }
  ).publishedAt;
  if (publishedAtValue instanceof Timestamp) {
    cloned.publishedAt = publishedAtValue.toMillis();
  } else if (typeof publishedAtValue === "number") {
    cloned.publishedAt = publishedAtValue;
  } else if (typeof publishedAtValue === "string") {
    cloned.publishedAt = new Date(publishedAtValue).getTime();
  } else {
    delete (cloned as Partial<Workspace>).publishedAt;
  }

  return cloned;
}

export function getFileType(
  filename: string,
  mimeType?: string,
): ProjectDocumentKind {
  const normalizedMime = mimeType?.toLowerCase();
  if (normalizedMime) {
    if (normalizedMime.startsWith("image/")) {
      return "image";
    }
    if (normalizedMime.startsWith("video/")) {
      return "video";
    }
    if (normalizedMime === "application/pdf") {
      return "pdf";
    }
  }

  const extension = filename.split(".").pop()?.toLowerCase();
  switch (extension) {
    case "pdf":
      return "pdf";
    case "jpg":
    case "jpeg":
    case "png":
    case "gif":
    case "webp":
      return "image";
    case "mp4":
    case "webm":
      return "video";
    case "md":
      return "md";
    case "doc":
    case "docx":
      return "doc";
    case "txt":
      return "txt";
    default:
      return "txt";
  }
}

/** Re-export commonly used items so domain modules don't repeat these imports */
export { isOfflineFirebaseError, logger, db, auth };
export { Timestamp };
