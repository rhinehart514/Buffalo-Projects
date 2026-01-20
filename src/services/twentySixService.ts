/**
 * TwentySix Program Service
 *
 * Handles all TwentySix program operations including:
 * - Resource volunteer sign-ups
 * - Resource management (admin)
 */

import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
  Timestamp,
} from "firebase/firestore";
import { nanoid } from "nanoid";

import { logger } from "../utils/logger";

import { db } from "./firebase";

export interface TwentySixResource {
  id: string;
  name: string;
  email: string;
  expertise: string;
  status: "pending" | "approved" | "active";
  createdAt: string;
  helpedCount?: number;
}

export interface CreateTwentySixResourceInput {
  name: string;
  email: string;
  expertise: string;
}

class TwentySixService {
  private static instance: TwentySixService;

  private constructor() {
    return;
  }

  static getInstance(): TwentySixService {
    if (!TwentySixService.instance) {
      TwentySixService.instance = new TwentySixService();
    }
    return TwentySixService.instance;
  }

  /**
   * Create a new TwentySix resource volunteer sign-up
   * @param resourceData - The resource volunteer data (name, email, expertise)
   * @returns The created resource ID
   */
  async createResource(
    resourceData: CreateTwentySixResourceInput,
  ): Promise<string> {
    try {
      const firestore = db;
      if (!firestore) {
        throw new Error("Firestore not initialized");
      }

      const resourceId = nanoid();
      const resourceRef = doc(firestore, "twentySixResources", resourceId);

      // Check for duplicate email
      try {
        const existingResource = await this.getResourceByEmail(
          resourceData.email,
        );
        if (existingResource) {
          throw new Error(
            "This email has already been registered as a TwentySix resource",
          );
        }
      } catch {
        // Ignore permission errors - non-authenticated users can't query
        logger.info(
          "Could not check for duplicate email (expected for unauthenticated users)",
        );
      }

      const firebaseResource = {
        id: resourceId,
        name: resourceData.name.trim(),
        email: resourceData.email.trim().toLowerCase(),
        expertise: resourceData.expertise.trim(),
        status: "pending" as const,
        createdAt: serverTimestamp(),
        helpedCount: 0,
      };

      await setDoc(resourceRef, firebaseResource);

      logger.info("TwentySix resource created:", resourceId);
      return resourceId;
    } catch (error) {
      logger.error("Error creating TwentySix resource:", error);
      throw error;
    }
  }

  /**
   * Get a TwentySix resource by email (for duplicate checking)
   * @param email - The email to search for
   * @returns The resource if found, null otherwise
   */
  async getResourceByEmail(
    email: string,
  ): Promise<{ id: string; email: string } | null> {
    try {
      const firestore = db;
      if (!firestore) {
        logger.warn("Firestore not initialized");
        return null;
      }

      const resourcesRef = collection(firestore, "twentySixResources");
      const q = query(
        resourcesRef,
        where("email", "==", email.trim().toLowerCase()),
        limit(1),
      );

      const snapshot = await getDocs(q);

      if (snapshot.empty) {
        return null;
      }

      const firstDoc = snapshot.docs[0];
      if (!firstDoc) {
        return null;
      }

      const data = firstDoc.data();
      return {
        id: firstDoc.id,
        email: data["email"] as string,
      };
    } catch (error) {
      if (
        error instanceof Error &&
        error.message.includes("permission-denied")
      ) {
        logger.info(
          "Permission denied checking for existing resource (expected for non-admin)",
        );
        return null;
      }
      logger.error("Error checking for existing TwentySix resource:", error);
      return null;
    }
  }

  /**
   * Get all TwentySix resources (admin only)
   * @returns Array of all resource volunteers
   */
  async getAllResources(): Promise<TwentySixResource[]> {
    try {
      const firestore = db;
      if (!firestore) {
        throw new Error("Firestore not initialized");
      }

      const resourcesRef = collection(firestore, "twentySixResources");
      const q = query(resourcesRef, orderBy("createdAt", "desc"));

      const snapshot = await getDocs(q);

      return snapshot.docs.map((doc) => {
        const data = doc.data();
        return {
          id: doc.id,
          name: data["name"] as string,
          email: data["email"] as string,
          expertise: data["expertise"] as string,
          status: data["status"] as TwentySixResource["status"],
          createdAt:
            data["createdAt"] instanceof Timestamp
              ? data["createdAt"].toDate().toISOString()
              : new Date().toISOString(),
          helpedCount: data["helpedCount"] as number | undefined,
        };
      });
    } catch (error) {
      logger.error("Error getting all TwentySix resources:", error);
      throw error;
    }
  }

  /**
   * Get a single TwentySix resource by ID
   */
  async getResource(resourceId: string): Promise<TwentySixResource | null> {
    try {
      const firestore = db;
      if (!firestore) {
        return null;
      }

      const resourceRef = doc(firestore, "twentySixResources", resourceId);
      const snapshot = await getDoc(resourceRef);

      if (!snapshot.exists()) {
        return null;
      }

      const data = snapshot.data();
      return {
        id: snapshot.id,
        name: data["name"] as string,
        email: data["email"] as string,
        expertise: data["expertise"] as string,
        status: data["status"] as TwentySixResource["status"],
        createdAt:
          data["createdAt"] instanceof Timestamp
            ? data["createdAt"].toDate().toISOString()
            : new Date().toISOString(),
        helpedCount: data["helpedCount"] as number | undefined,
      };
    } catch (error) {
      logger.error("Error getting TwentySix resource:", error);
      return null;
    }
  }
}

export const twentySixService = TwentySixService.getInstance();
