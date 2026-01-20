/**
 * Media Upload Service
 *
 * Handles all file and image upload operations:
 * - Project documents (PDF, images, etc.)
 * - Cover images
 * - Project screenshots/images
 */

import {
  doc,
  getDoc,
  updateDoc,
  arrayUnion,
  serverTimestamp,
} from "firebase/firestore";
import {
  ref,
  uploadBytesResumable,
  getDownloadURL,
  deleteObject,
} from "firebase/storage";
import { nanoid } from "nanoid";

import type { ProjectDocument, ProjectDocumentKind } from "../types";
import { logger } from "../utils/logger";

import { failureNotificationService } from "./failureNotificationService";
import { db, storage, auth } from "./firebase";

// Constants
const MAX_IMAGE_SIZE = 5 * 1024 * 1024; // 5MB
const MAX_PROJECT_IMAGES = 10;
const UPLOAD_TIMEOUT = 60000; // 60 seconds

export interface UploadOptions {
  onProgress?: (progress: number) => void;
}

export interface DocumentUploadOptions extends UploadOptions {
  title?: string;
  category?: string;
}

class MediaUploadService {
  private static instance: MediaUploadService;

  private constructor() {
    return;
  }

  static getInstance(): MediaUploadService {
    if (!MediaUploadService.instance) {
      MediaUploadService.instance = new MediaUploadService();
    }
    return MediaUploadService.instance;
  }

  /**
   * Upload a document to a workspace
   */
  async uploadDocument(
    workspaceCode: string,
    file: File,
    options: DocumentUploadOptions = {},
  ): Promise<ProjectDocument> {
    const authInstance = auth;
    const firestore = db;
    const storageInstance = storage;

    if (!authInstance?.currentUser) {
      throw new Error("User must be authenticated");
    }

    if (!firestore) {
      throw new Error("Firebase Firestore is not initialized");
    }

    if (!storageInstance) {
      throw new Error("Firebase Storage is not initialized");
    }

    try {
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
      const docType = this.getFileType(file.name, file.type);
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

  /**
   * Delete a document from a workspace
   */
  async deleteDocument(
    workspaceCode: string,
    document: ProjectDocument,
  ): Promise<void> {
    const authInstance = auth;
    const firestore = db;
    const storageInstance = storage;

    if (!authInstance?.currentUser) {
      throw new Error("User must be authenticated");
    }

    if (!firestore) {
      throw new Error("Firebase Firestore is not initialized");
    }

    try {
      // Delete from storage
      if (storageInstance && document.storageFullPath) {
        try {
          const storageRef = ref(storageInstance, document.storageFullPath);
          await deleteObject(storageRef);
        } catch (storageError) {
          logger.warn("Failed to remove document from storage", storageError);
        }
      }

      // Update workspace
      const workspaceRef = doc(firestore, "workspaces", workspaceCode);
      const workspaceSnapshot = await getDoc(workspaceRef);

      if (!workspaceSnapshot.exists()) {
        return;
      }

      const workspaceData = workspaceSnapshot.data();
      const documents = (
        (workspaceData?.["documents"] ?? []) as ProjectDocument[]
      ).filter((entry: ProjectDocument) => entry.id !== document.id);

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

  /**
   * Upload a cover image for a workspace
   */
  async uploadCoverImage(
    workspaceCode: string,
    file: File,
    options: UploadOptions = {},
  ): Promise<string> {
    this.validateImageFile(file);

    const authInstance = auth;
    const firestore = db;
    const storageInstance = storage;

    if (!authInstance?.currentUser) {
      throw new Error("User must be authenticated");
    }

    if (!firestore || !storageInstance) {
      throw new Error("Firebase is not initialized");
    }

    try {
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

      const snapshot = await this.uploadWithTimeout(
        uploadTask,
        options.onProgress,
      );
      const downloadURL = await getDownloadURL(snapshot.ref);

      await updateDoc(doc(firestore, "workspaces", workspaceCode), {
        "assets.coverImage": downloadURL,
        lastModified: serverTimestamp(),
      });

      logger.info("Cover image uploaded successfully", {
        workspaceCode,
        fileName,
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

  /**
   * Delete a cover image from a workspace
   */
  async deleteCoverImage(
    workspaceCode: string,
    currentCoverUrl?: string,
  ): Promise<void> {
    const authInstance = auth;
    const firestore = db;
    const storageInstance = storage;

    if (!authInstance?.currentUser) {
      throw new Error("User must be authenticated");
    }

    if (!firestore) {
      throw new Error("Firebase Firestore is not initialized");
    }

    try {
      // Try to delete from storage if URL provided
      if (storageInstance && currentCoverUrl) {
        await this.deleteImageFromStorage(currentCoverUrl);
      }

      await updateDoc(doc(firestore, "workspaces", workspaceCode), {
        "assets.coverImage": null,
        lastModified: serverTimestamp(),
      });

      logger.info("Cover image deleted successfully", { workspaceCode });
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

  /**
   * Upload a project image (screenshot)
   */
  async uploadProjectImage(
    workspaceCode: string,
    file: File,
    currentImages: string[] = [],
    options: UploadOptions = {},
  ): Promise<string> {
    this.validateImageFile(file);

    if (currentImages.length >= MAX_PROJECT_IMAGES) {
      throw new Error(`Maximum ${MAX_PROJECT_IMAGES} images allowed`);
    }

    const authInstance = auth;
    const firestore = db;
    const storageInstance = storage;

    if (!authInstance?.currentUser) {
      throw new Error("User must be authenticated");
    }

    if (!firestore || !storageInstance) {
      throw new Error("Firebase is not initialized");
    }

    try {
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

      const snapshot = await this.uploadWithTimeout(
        uploadTask,
        options.onProgress,
      );
      const downloadURL = await getDownloadURL(snapshot.ref);

      await updateDoc(doc(firestore, "workspaces", workspaceCode), {
        "assets.screenshots": [...currentImages, downloadURL],
        lastModified: serverTimestamp(),
      });

      logger.info("Project image uploaded successfully", {
        workspaceCode,
        fileName,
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

  /**
   * Delete a project image
   */
  async deleteProjectImage(
    workspaceCode: string,
    imageUrl: string,
    currentImages: string[],
  ): Promise<void> {
    const authInstance = auth;
    const firestore = db;
    const storageInstance = storage;

    if (!authInstance?.currentUser) {
      throw new Error("User must be authenticated");
    }

    if (!firestore) {
      throw new Error("Firebase Firestore is not initialized");
    }

    try {
      // Delete from storage
      if (storageInstance) {
        await this.deleteImageFromStorage(imageUrl);
      }

      // Update workspace
      const updatedImages = currentImages.filter((url) => url !== imageUrl);
      await updateDoc(doc(firestore, "workspaces", workspaceCode), {
        "assets.screenshots": updatedImages,
        lastModified: serverTimestamp(),
      });

      logger.info("Project image deleted successfully", {
        workspaceCode,
        imageUrl,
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

  // Private helper methods

  private validateImageFile(file: File): void {
    if (!file.type.startsWith("image/")) {
      throw new Error("File must be an image");
    }

    if (file.size > MAX_IMAGE_SIZE) {
      throw new Error("Image must be smaller than 5MB");
    }
  }

  private async uploadWithTimeout(
    uploadTask: ReturnType<typeof uploadBytesResumable>,
    onProgress?: (progress: number) => void,
  ): Promise<ReturnType<typeof uploadBytesResumable>["snapshot"]> {
    return Promise.race([
      new Promise<ReturnType<typeof uploadBytesResumable>["snapshot"]>(
        (resolve, reject) => {
          uploadTask.on(
            "state_changed",
            (taskSnapshot) => {
              if (onProgress && taskSnapshot.totalBytes > 0) {
                const progress = Math.round(
                  (taskSnapshot.bytesTransferred / taskSnapshot.totalBytes) *
                    100,
                );
                onProgress(progress);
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
          UPLOAD_TIMEOUT,
        ),
      ),
    ]);
  }

  private async deleteImageFromStorage(imageUrl: string): Promise<void> {
    const storageInstance = storage;
    if (!storageInstance) {
      return;
    }

    try {
      const url = new URL(imageUrl);
      const pathMatch = url.pathname.match(/\/o\/(.+?)\?/);
      if (pathMatch) {
        const storagePath = decodeURIComponent(pathMatch[1] ?? "");
        const storageRef = ref(storageInstance, storagePath);
        await deleteObject(storageRef);
      }
    } catch (storageError) {
      logger.warn("Failed to remove image from storage", storageError);
    }
  }

  private getFileType(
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
      default:
        return "txt";
    }
  }
}

export const mediaUploadService = MediaUploadService.getInstance();
