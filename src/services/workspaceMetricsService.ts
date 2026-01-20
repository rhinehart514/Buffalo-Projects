/**
 * Workspace Metrics Service
 *
 * Handles workspace engagement metrics in Firestore:
 * - View counts
 * - Appreciations (likes)
 * - Comment counts
 */

import {
  doc,
  getDoc,
  updateDoc,
  setDoc,
  serverTimestamp,
  increment,
} from "firebase/firestore";

import { logger } from "../utils/logger";

import { db } from "./firebase";

class WorkspaceMetricsService {
  private static instance: WorkspaceMetricsService;

  private constructor() {
    return;
  }

  static getInstance(): WorkspaceMetricsService {
    if (!WorkspaceMetricsService.instance) {
      WorkspaceMetricsService.instance = new WorkspaceMetricsService();
    }
    return WorkspaceMetricsService.instance;
  }

  /**
   * Increment view count for a workspace
   */
  async incrementViewCount(code: string): Promise<void> {
    try {
      const firestore = db;
      if (!firestore) {
        logger.debug(
          "Firestore not initialized; skipping view count increment",
        );
        return;
      }

      await updateDoc(doc(firestore, "workspaces", code), {
        views: increment(1),
        lastViewedAt: serverTimestamp(),
      });
    } catch (error) {
      logger.error("Error incrementing view count:", error);
      // Don't throw - this is non-critical
    }
  }

  /**
   * Increment appreciation (like) count for a workspace
   * @returns The new appreciation count
   */
  async incrementAppreciation(code: string): Promise<number> {
    try {
      const firestore = db;
      if (!firestore) {
        logger.debug(
          "Firestore not initialized; skipping appreciation increment",
        );
        return 0;
      }

      const workspaceRef = doc(firestore, "workspaces", code);

      await updateDoc(workspaceRef, {
        appreciations: increment(1),
        lastModified: serverTimestamp(),
      });

      // Get updated count to return
      const workspaceSnapshot = await getDoc(workspaceRef);
      const workspaceData = workspaceSnapshot.data();

      return (workspaceData?.["appreciations"] as number) || 0;
    } catch (error) {
      logger.error("Error incrementing appreciation:", error);
      throw error;
    }
  }

  /**
   * Adjust comment count for a workspace (increment or decrement)
   */
  async adjustCommentCount(code: string, delta: number): Promise<void> {
    try {
      const firestore = db;
      if (!firestore) {
        logger.debug(
          "Firestore not initialized; skipping comment count adjustment",
        );
        return;
      }

      const workspaceRef = doc(firestore, "workspaces", code);

      await updateDoc(workspaceRef, {
        commentCount: increment(delta),
        lastModified: serverTimestamp(),
      });

      // Ensure count doesn't go negative
      const workspaceSnapshot = await getDoc(workspaceRef);
      const workspaceData = workspaceSnapshot.data();
      const currentCount = (workspaceData?.["commentCount"] as number) ?? 0;

      if (currentCount < 0) {
        await updateDoc(workspaceRef, { commentCount: 0 });
      }

      // Also update public_projects if slug exists
      const slug = workspaceData?.["slug"] as string | undefined;

      if (slug) {
        await setDoc(
          doc(firestore, "public_projects", slug),
          {
            commentCount: increment(delta),
            updatedAt: serverTimestamp(),
          },
          { merge: true },
        );

        // Fix negative count in public_projects too
        if (currentCount < 0) {
          try {
            await updateDoc(doc(firestore, "public_projects", slug), {
              commentCount: 0,
            });
          } catch {
            await setDoc(
              doc(firestore, "public_projects", slug),
              { commentCount: 0 },
              { merge: true },
            );
          }
        }
      }
    } catch (error) {
      logger.warn("Error adjusting comment count", error);
    }
  }

  /**
   * Get current metrics for a workspace
   */
  async getMetrics(code: string): Promise<{
    views: number;
    appreciations: number;
    commentCount: number;
  }> {
    try {
      const firestore = db;
      if (!firestore) {
        return { views: 0, appreciations: 0, commentCount: 0 };
      }

      const workspaceRef = doc(firestore, "workspaces", code);
      const snapshot = await getDoc(workspaceRef);

      if (!snapshot.exists()) {
        return { views: 0, appreciations: 0, commentCount: 0 };
      }

      const data = snapshot.data();
      return {
        views: (data["views"] as number) || 0,
        appreciations: (data["appreciations"] as number) || 0,
        commentCount: (data["commentCount"] as number) || 0,
      };
    } catch (error) {
      logger.error("Error getting workspace metrics:", error);
      return { views: 0, appreciations: 0, commentCount: 0 };
    }
  }
}

export const workspaceMetricsService = WorkspaceMetricsService.getInstance();
