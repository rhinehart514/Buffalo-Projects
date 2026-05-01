/**
 * User Data Service
 *
 * Handles user-related Firestore operations:
 * - Shortlist management
 * - User data deletion
 * - Public creators listing
 */

import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  deleteDoc,
  query,
  where,
  arrayUnion,
  arrayRemove,
} from "firebase/firestore";

import { logger } from "../utils/logger";

import { failureNotificationService } from "./failureNotificationService";
import { db, auth } from "./firebase";

import type { User } from "@/types/accelerator";

class UserDataService {
  private static instance: UserDataService;

  private constructor() {
    return;
  }

  static getInstance(): UserDataService {
    if (!UserDataService.instance) {
      UserDataService.instance = new UserDataService();
    }
    return UserDataService.instance;
  }

  /**
   * Get user's shortlisted projects
   */
  async getShortlistedProjects(userId?: string): Promise<string[]> {
    const authInstance = auth;
    const targetUserId = userId || authInstance?.currentUser?.uid;

    if (!targetUserId) {
      return [];
    }

    const firestore = db;
    if (!firestore) {
      return [];
    }

    try {
      const userRef = doc(firestore, "users", targetUserId);
      const snapshot = await getDoc(userRef);

      if (!snapshot.exists()) {
        return [];
      }

      const data = snapshot.data() as
        | { shortlistedProjects?: unknown }
        | undefined;
      const shortlist = data?.shortlistedProjects;

      return Array.isArray(shortlist)
        ? shortlist.filter(
            (value): value is string => typeof value === "string",
          )
        : [];
    } catch (error) {
      logger.warn("Failed to load shortlist", error);
      return [];
    }
  }

  /**
   * Add a project to user's shortlist
   */
  async addProjectToShortlist(
    projectCode: string,
    userId?: string,
  ): Promise<void> {
    const authInstance = auth;
    const targetUserId = userId || authInstance?.currentUser?.uid;

    if (!targetUserId) {
      throw new Error("User must be signed in to shortlist projects");
    }

    const firestore = db;
    if (!firestore) {
      throw new Error("Firebase Firestore is not initialized");
    }

    await setDoc(
      doc(firestore, "users", targetUserId),
      { shortlistedProjects: arrayUnion(projectCode) },
      { merge: true },
    );
  }

  /**
   * Remove a project from user's shortlist
   */
  async removeProjectFromShortlist(
    projectCode: string,
    userId?: string,
  ): Promise<void> {
    const authInstance = auth;
    const targetUserId = userId || authInstance?.currentUser?.uid;

    if (!targetUserId) {
      throw new Error("User must be signed in to update shortlist");
    }

    const firestore = db;
    if (!firestore) {
      throw new Error("Firebase Firestore is not initialized");
    }

    await setDoc(
      doc(firestore, "users", targetUserId),
      { shortlistedProjects: arrayRemove(projectCode) },
      { merge: true },
    );
  }

  /**
   * Delete all user data from Firestore
   */
  async deleteUserData(userId: string): Promise<void> {
    const firestore = db;

    if (!firestore) {
      throw new Error("Firebase Firestore is not initialized");
    }

    try {
      await deleteDoc(doc(firestore, "users", userId));
      logger.info("User data deleted successfully", { userId });
    } catch (error) {
      logger.error("Error deleting user data:", error);

      failureNotificationService.reportFailure(error, {
        operation: "Delete user data",
        category: "delete",
        message: "Failed to delete user profile data",
        isTransient: false,
        recovery: "manual",
        metadata: { userId },
      });

      throw error;
    }
  }

  /**
   * Get public creators (users with at least one published project)
   */
  async getPublicCreators(
    ownerIds: string[],
    options: { limit?: number; buffaloConnection?: string } = {},
  ): Promise<User[]> {
    const firestore = db;
    if (!firestore) {
      logger.warn("Firestore not initialized; returning empty creators list");
      return [];
    }

    try {
      if (ownerIds.length === 0) {
        return [];
      }

      const users: User[] = [];
      const batchSize = 30; // Firestore "in" queries support max 30 values

      for (let i = 0; i < ownerIds.length; i += batchSize) {
        const batch = ownerIds.slice(i, i + batchSize);
        const usersQuery = query(
          collection(firestore, "users"),
          where("__name__", "in", batch),
        );

        const snapshot = await getDocs(usersQuery);
        snapshot.forEach((doc) => {
          const userData = doc.data() as User;
          // Filter by buffaloConnection if specified
          if (
            !options.buffaloConnection ||
            userData.buffaloConnection === options.buffaloConnection
          ) {
            users.push({ ...userData, uid: doc.id });
          }
        });
      }

      return options.limit ? users.slice(0, options.limit) : users;
    } catch (error) {
      logger.error("Error fetching public creators", { error });
      return [];
    }
  }
}

export const userDataService = UserDataService.getInstance();
