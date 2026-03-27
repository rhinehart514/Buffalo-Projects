/**
 * Document and image upload/delete operations for workspaces.
 */

import {
  doc,
  getDoc,
  updateDoc,
  serverTimestamp,
  arrayUnion,
} from "firebase/firestore";
import {
  ref,
  uploadBytesResumable,
  getDownloadURL,
  deleteObject,
} from "firebase/storage";
import { nanoid } from "nanoid";

import type { ProjectDocument } from "../../types";

import { failureNotificationService } from "../failureNotificationService";
import { storage } from "../firebase";

import {
  type FirebaseWorkspace,
  getFileType,
  logger,
  db,
  auth,
} from "./_helpers";
import { getWorkspace } from "./workspaces";

// ── Document upload / delete ──

export async function uploadDocument(
  workspaceCode: string,
  file: File,
  options: {
    title?: string;
    category?: string;
    onProgress?: (progress: number) => void;
  } = {},
): Promise<ProjectDocument> {
  const authInstance = auth;
  const firestore = db;
  const storageInstance = storage;

  if (!authInstance || !authInstance.currentUser) {
    throw new Error("User must be authenticated");
  }

  if (!firestore) {
    throw new Error("Firebase Firestore is not initialized");
  }

  if (!storageInstance) {
    throw new Error("Firebase Storage is not initialized");
  }

  try {
    const workspace = await getWorkspace(workspaceCode);
    if (!workspace) {
      throw new Error("Workspace not found");
    }

    const documentId = nanoid();
    const fileName = `${documentId}_${file.name}`;
    const storageRef = ref(
      storageInstance,
      `evidence/${authInstance.currentUser.uid}/${workspaceCode}/${fileName}`,
    );

    const uploadTask = uploadBytesResumable(storageRef, file);

    const snapshot = await new Promise<
      ReturnType<typeof uploadBytesResumable>["snapshot"]
    >((resolve, reject) => {
      uploadTask.on(
        "state_changed",
        (taskSnapshot) => {
          if (options.onProgress && taskSnapshot.totalBytes > 0) {
            const progress = Math.round(
              (taskSnapshot.bytesTransferred / taskSnapshot.totalBytes) * 100,
            );
            options.onProgress(progress);
          }
        },
        (error) => reject(error),
        () => resolve(uploadTask.snapshot),
      );
    });

    const downloadURL = await getDownloadURL(snapshot.ref);

    const docType = getFileType(file.name, file.type);
    const previewUrl = docType === "image" ? downloadURL : undefined;

    const document: ProjectDocument = {
      id: documentId,
      name: options.title || file.name,
      type: docType,
      size: file.size,
      uploadedAt: new Date().toISOString(),
      ...(previewUrl ? { previewUrl } : {}),
      storagePath: downloadURL,
      storageFullPath: snapshot.ref.fullPath,
    };

    await updateDoc(doc(firestore, "workspaces", workspaceCode), {
      documents: arrayUnion(document),
      lastModified: serverTimestamp(),
    });

    return document;
  } catch (error) {
    logger.error("Error uploading document:", error);

    failureNotificationService.reportFailure(error, {
      operation: "Upload document",
      category: "upload",
      message: "Failed to upload document",
      isTransient: false,
      recovery: "retry",
      metadata: { workspaceCode, fileName: file.name, fileSize: file.size },
    });

    throw error;
  }
}

export async function deleteDocument(
  workspaceCode: string,
  document: ProjectDocument,
): Promise<void> {
  const authInstance = auth;
  const firestore = db;
  const storageInstance = storage;

  if (!authInstance || !authInstance.currentUser) {
    throw new Error("User must be authenticated");
  }

  if (!firestore) {
    throw new Error("Firebase Firestore is not initialized");
  }

  try {
    if (storageInstance && document.storageFullPath) {
      try {
        const storageRef = ref(storageInstance, document.storageFullPath);
        await deleteObject(storageRef);
      } catch (storageError) {
        logger.warn("Failed to remove document from storage", storageError);
      }
    }

    const workspaceRef = doc(firestore, "workspaces", workspaceCode);
    const workspaceSnapshot = await getDoc(workspaceRef);
    if (!workspaceSnapshot.exists()) {
      return;
    }

    const workspaceData = workspaceSnapshot.data() as FirebaseWorkspace;
    const documents = (workspaceData.documents ?? []).filter(
      (entry) => entry.id !== document.id,
    );

    await updateDoc(workspaceRef, {
      documents,
      lastModified: serverTimestamp(),
    });
  } catch (error) {
    logger.error("Error deleting document:", error);

    failureNotificationService.reportFailure(error, {
      operation: "Delete document",
      category: "delete",
      message: "Failed to delete document",
      isTransient: false,
      recovery: "retry",
      metadata: {
        workspaceCode,
        documentId: document.id,
        documentName: document.name,
      },
    });

    throw error;
  }
}

// ── Cover image ──

export async function uploadCoverImage(
  workspaceCode: string,
  file: File,
  options: {
    onProgress?: (progress: number) => void;
  } = {},
): Promise<string> {
  const authInstance = auth;
  const firestore = db;
  const storageInstance = storage;

  if (!authInstance || !authInstance.currentUser) {
    throw new Error("User must be authenticated");
  }

  if (!firestore) {
    throw new Error("Firebase Firestore is not initialized");
  }

  if (!storageInstance) {
    throw new Error("Firebase Storage is not initialized");
  }

  if (!file.type.startsWith("image/")) {
    throw new Error("File must be an image");
  }

  const MAX_SIZE = 5 * 1024 * 1024;
  if (file.size > MAX_SIZE) {
    throw new Error("Image must be smaller than 5MB");
  }

  try {
    const workspace = await Promise.race([
      getWorkspace(workspaceCode),
      new Promise<null>((_, reject) =>
        setTimeout(
          () => reject(new Error("Workspace verification timeout")),
          10000,
        ),
      ),
    ]);

    if (!workspace) {
      throw new Error("Workspace not found");
    }

    const imageId = nanoid();
    const fileName = `cover_${imageId}_${file.name}`;
    const storageRef = ref(
      storageInstance,
      `covers/${authInstance.currentUser.uid}/${workspaceCode}/${fileName}`,
    );

    const uploadTask = uploadBytesResumable(storageRef, file);

    if (options.onProgress) {
      options.onProgress(0);
    }

    const snapshot = await Promise.race([
      new Promise<ReturnType<typeof uploadBytesResumable>["snapshot"]>(
        (resolve, reject) => {
          uploadTask.on(
            "state_changed",
            (taskSnapshot) => {
              if (options.onProgress && taskSnapshot.totalBytes > 0) {
                const progress = Math.round(
                  (taskSnapshot.bytesTransferred / taskSnapshot.totalBytes) *
                    100,
                );
                options.onProgress(progress);
              }
            },
            (error) => reject(error),
            () => resolve(uploadTask.snapshot),
          );
        },
      ),
      new Promise<never>((_, reject) =>
        setTimeout(
          () =>
            reject(new Error("Upload timeout - please check your connection")),
          60000,
        ),
      ),
    ]);

    const downloadURL = await getDownloadURL(snapshot.ref);

    await updateDoc(doc(firestore, "workspaces", workspaceCode), {
      "assets.coverImage": downloadURL,
      lastModified: serverTimestamp(),
    });

    return downloadURL;
  } catch (error) {
    logger.error("Error uploading cover image:", error);

    failureNotificationService.reportFailure(error, {
      operation: "Upload cover image",
      category: "upload",
      message: "Failed to upload cover image",
      isTransient: false,
      recovery: "retry",
      metadata: { workspaceCode, fileName: file.name, fileSize: file.size },
    });

    throw error;
  }
}

export async function deleteCoverImage(workspaceCode: string): Promise<void> {
  const authInstance = auth;
  const firestore = db;
  const storageInstance = storage;

  if (!authInstance || !authInstance.currentUser) {
    throw new Error("User must be authenticated");
  }

  if (!firestore) {
    throw new Error("Firebase Firestore is not initialized");
  }

  try {
    const workspace = await getWorkspace(workspaceCode);
    if (!workspace?.assets?.coverImage) {
      return;
    }

    if (storageInstance) {
      try {
        const url = new URL(workspace.assets.coverImage);
        const pathMatch = url.pathname.match(/\/o\/(.+?)\?/);
        if (pathMatch) {
          const storagePath = decodeURIComponent(pathMatch[1] ?? "");
          const storageRef = ref(storageInstance, storagePath);
          await deleteObject(storageRef);
        }
      } catch (storageError) {
        logger.warn("Failed to remove cover image from storage", storageError);
      }
    }

    await updateDoc(doc(firestore, "workspaces", workspaceCode), {
      "assets.coverImage": null,
      lastModified: serverTimestamp(),
    });
  } catch (error) {
    logger.error("Error deleting cover image:", error);

    failureNotificationService.reportFailure(error, {
      operation: "Delete cover image",
      category: "delete",
      message: "Failed to delete cover image",
      isTransient: false,
      recovery: "retry",
      metadata: { workspaceCode },
    });

    throw error;
  }
}

// ── Project images (screenshots) ──

export async function uploadProjectImage(
  workspaceCode: string,
  file: File,
  options: {
    onProgress?: (progress: number) => void;
  } = {},
): Promise<string> {
  const authInstance = auth;
  const firestore = db;
  const storageInstance = storage;

  if (!authInstance || !authInstance.currentUser) {
    throw new Error("User must be authenticated");
  }

  if (!firestore) {
    throw new Error("Firebase Firestore is not initialized");
  }

  if (!storageInstance) {
    throw new Error("Firebase Storage is not initialized");
  }

  if (!file.type.startsWith("image/")) {
    throw new Error("File must be an image");
  }

  const MAX_SIZE = 5 * 1024 * 1024;
  if (file.size > MAX_SIZE) {
    throw new Error("Image must be smaller than 5MB");
  }

  try {
    const workspace = await Promise.race([
      getWorkspace(workspaceCode),
      new Promise<null>((_, reject) =>
        setTimeout(
          () => reject(new Error("Workspace verification timeout")),
          10000,
        ),
      ),
    ]);

    if (!workspace) {
      throw new Error("Workspace not found");
    }

    const currentImages = workspace.assets?.screenshots || [];
    if (currentImages.length >= 10) {
      throw new Error("Maximum 10 images allowed");
    }

    const imageId = nanoid();
    const fileName = `image_${imageId}_${file.name}`;
    const storageRef = ref(
      storageInstance,
      `project-images/${authInstance.currentUser.uid}/${workspaceCode}/${fileName}`,
    );

    const uploadTask = uploadBytesResumable(storageRef, file);

    if (options.onProgress) {
      options.onProgress(0);
    }

    const snapshot = await Promise.race([
      new Promise<ReturnType<typeof uploadBytesResumable>["snapshot"]>(
        (resolve, reject) => {
          uploadTask.on(
            "state_changed",
            (taskSnapshot) => {
              if (options.onProgress && taskSnapshot.totalBytes > 0) {
                const progress = Math.round(
                  (taskSnapshot.bytesTransferred / taskSnapshot.totalBytes) *
                    100,
                );
                options.onProgress(progress);
              }
            },
            (error) => reject(error),
            () => resolve(uploadTask.snapshot),
          );
        },
      ),
      new Promise<never>((_, reject) =>
        setTimeout(
          () =>
            reject(new Error("Upload timeout - please check your connection")),
          60000,
        ),
      ),
    ]);

    const downloadURL = await getDownloadURL(snapshot.ref);

    await updateDoc(doc(firestore, "workspaces", workspaceCode), {
      "assets.screenshots": [...currentImages, downloadURL],
      lastModified: serverTimestamp(),
    });

    return downloadURL;
  } catch (error) {
    logger.error("Error uploading project image:", error);

    failureNotificationService.reportFailure(error, {
      operation: "Upload project image",
      category: "upload",
      message: "Failed to upload project image",
      isTransient: false,
      recovery: "retry",
      metadata: { workspaceCode, fileName: file.name, fileSize: file.size },
    });

    throw error;
  }
}

export async function deleteProjectImage(
  workspaceCode: string,
  imageUrl: string,
): Promise<void> {
  const authInstance = auth;
  const firestore = db;
  const storageInstance = storage;

  if (!authInstance || !authInstance.currentUser) {
    throw new Error("User must be authenticated");
  }

  if (!firestore) {
    throw new Error("Firebase Firestore is not initialized");
  }

  try {
    const workspace = await getWorkspace(workspaceCode);
    if (!workspace?.assets?.screenshots) {
      return;
    }

    if (storageInstance) {
      try {
        const url = new URL(imageUrl);
        const pathMatch = url.pathname.match(/\/o\/(.+?)\?/);
        if (pathMatch) {
          const storagePath = decodeURIComponent(pathMatch[1] ?? "");
          const storageRef = ref(storageInstance, storagePath);
          await deleteObject(storageRef);
        }
      } catch (storageError) {
        logger.warn(
          "Failed to remove project image from storage",
          storageError,
        );
      }
    }

    const updatedImages = workspace.assets.screenshots.filter(
      (url) => url !== imageUrl,
    );
    await updateDoc(doc(firestore, "workspaces", workspaceCode), {
      "assets.screenshots": updatedImages,
      lastModified: serverTimestamp(),
    });
  } catch (error) {
    logger.error("Error deleting project image:", error);

    failureNotificationService.reportFailure(error, {
      operation: "Delete project image",
      category: "delete",
      message: "Failed to delete project image",
      isTransient: false,
      recovery: "retry",
      metadata: { workspaceCode, imageUrl },
    });

    throw error;
  }
}
