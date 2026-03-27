/**
 * Builder/user-related queries and deprecated user data delegations.
 */

import { collection, getDocs, query, where } from "firebase/firestore";

import type { User } from "../../types";

import { userDataService } from "../userDataService";

import { logger, db } from "./_helpers";
import { getPublicWorkspaces } from "./workspaces";

export async function getPublicCreators(
  options: {
    limit?: number;
    buffaloConnection?: string;
  } = {},
): Promise<User[]> {
  const firestore = db;
  if (!firestore) {
    logger.warn("Firestore not initialized; returning empty creators list");
    return [];
  }

  try {
    const publicWorkspaces = await getPublicWorkspaces({
      limit: 1000,
      orderBy: "publishedAt",
      orderDirection: "desc",
    });

    const ownerIds = Array.from(
      new Set(publicWorkspaces.map((w) => w.ownerId).filter(Boolean)),
    );

    if (ownerIds.length === 0) {
      return [];
    }

    const users: User[] = [];
    const batchSize = 30;

    for (let i = 0; i < ownerIds.length; i += batchSize) {
      const batch = ownerIds.slice(i, i + batchSize);
      const usersQuery = query(
        collection(firestore, "users"),
        where("__name__", "in", batch),
      );

      const snapshot = await getDocs(usersQuery);
      snapshot.forEach((doc) => {
        const userData = doc.data() as User;
        if (
          !options.buffaloConnection ||
          userData.buffaloConnection === options.buffaloConnection
        ) {
          users.push({ ...userData, uid: doc.id });
        }
      });
    }

    const limitedUsers = options.limit ? users.slice(0, options.limit) : users;

    return limitedUsers;
  } catch (error) {
    logger.error("Error fetching public creators", { error });
    return [];
  }
}

// ── Deprecated delegations ──

/** @deprecated Use userDataService.getShortlistedProjects() directly */
export async function getShortlistedProjects(
  userId?: string,
): Promise<string[]> {
  return userDataService.getShortlistedProjects(userId);
}

/** @deprecated Use userDataService.addProjectToShortlist() directly */
export async function addProjectToShortlist(
  projectCode: string,
  userId?: string,
): Promise<void> {
  return userDataService.addProjectToShortlist(projectCode, userId);
}

/** @deprecated Use userDataService.removeProjectFromShortlist() directly */
export async function removeProjectFromShortlist(
  projectCode: string,
  userId?: string,
): Promise<void> {
  return userDataService.removeProjectFromShortlist(projectCode, userId);
}

/** @deprecated Use userDataService.deleteUserData() directly */
export async function deleteUserData(userId: string): Promise<void> {
  return userDataService.deleteUserData(userId);
}
