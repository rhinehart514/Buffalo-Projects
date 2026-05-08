import type { Timestamp } from "firebase-admin/firestore";
import { FieldValue } from "firebase-admin/firestore";

import { adminDb } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

// ── Types ──────────────────────────────────────────────────────────

interface ViewNotificationInput {
  builderId: string;
  handle: string;
  viewerId: string | null;
  viewerName: string | null;
  viewerRole: string | null;
  viewerAvatarUrl: string | null;
}

interface ViewAggregation {
  builderId: string;
  handle: string;
  date: string;
  viewCount: number;
  uniqueViewerIds: string[];
  lastViewerName: string | null;
  lastViewerRole: string | null;
  lastViewerAvatarUrl: string | null;
  notificationCreated: boolean;
  createdAt: Timestamp | FieldValue;
  updatedAt: Timestamp | FieldValue;
}

// ── Constants ──────────────────────────────────────────────────────

const VIEW_AGGREGATION_COLLECTION = "profile_view_aggregations";
const NOTIFICATIONS_COLLECTION = "notifications";

// Aggregation thresholds: notify after reaching these view counts
// This prevents spam while still keeping builders informed
const NOTIFICATION_THRESHOLDS = [1, 3, 5, 10, 25, 50, 100];

function isMissingFirestoreIndex(error: unknown): boolean {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : "";
  return (
    message.includes("FAILED_PRECONDITION") &&
    message.toLowerCase().includes("index")
  );
}

// ── Profile view notification aggregation ──────────────────────────

/**
 * Creates or updates a view notification for a builder.
 *
 * Aggregation strategy:
 * - One aggregation doc per builder per day
 * - Notification created at threshold view counts (1, 3, 5, 10, 25, 50, 100)
 * - First view of the day triggers immediate notification
 * - Subsequent views update the aggregation, notify at thresholds
 *
 * Messages:
 * - 1 view: "Someone viewed your profile"
 * - 3 views: "3 people viewed your profile today"
 * - etc.
 */
export async function createViewNotification(
  input: ViewNotificationInput,
): Promise<void> {
  const {
    builderId,
    handle,
    viewerId,
    viewerName,
    viewerRole,
    viewerAvatarUrl,
  } = input;

  try {
    const today = new Date().toISOString().split("T")[0]!;
    const aggregationId = `${builderId}_${today}`;
    const aggregationRef = adminDb
      .collection(VIEW_AGGREGATION_COLLECTION)
      .doc(aggregationId);

    // Use a transaction to safely increment and check thresholds
    await adminDb.runTransaction(async (transaction) => {
      const aggSnap = await transaction.get(aggregationRef);
      let currentCount = 0;
      let uniqueViewerIds: string[] = [];
      let shouldNotify = false;

      if (aggSnap.exists) {
        const data = aggSnap.data() as ViewAggregation;
        currentCount = data.viewCount;
        uniqueViewerIds = data.uniqueViewerIds || [];

        // Don't count the same viewer twice for unique count
        if (viewerId && !uniqueViewerIds.includes(viewerId)) {
          uniqueViewerIds.push(viewerId);
        }
      } else if (viewerId) {
        uniqueViewerIds = [viewerId];
      }

      const newCount = currentCount + 1;

      // Check if we hit a notification threshold
      for (const threshold of NOTIFICATION_THRESHOLDS) {
        if (currentCount < threshold && newCount >= threshold) {
          shouldNotify = true;
          break;
        }
      }

      // Update aggregation
      const updateData: Partial<ViewAggregation> = {
        builderId,
        handle,
        date: today,
        viewCount: newCount,
        uniqueViewerIds,
        lastViewerName: viewerName,
        lastViewerRole: viewerRole,
        lastViewerAvatarUrl: viewerAvatarUrl,
        updatedAt: FieldValue.serverTimestamp(),
      };

      if (!aggSnap.exists) {
        updateData.createdAt = FieldValue.serverTimestamp();
        updateData.notificationCreated = false;
      }

      transaction.set(aggregationRef, updateData, { merge: true });

      // Create notification if threshold reached
      if (shouldNotify) {
        const notificationRef = adminDb
          .collection(NOTIFICATIONS_COLLECTION)
          .doc();
        const message = buildViewNotificationMessage(
          newCount,
          viewerName,
          viewerRole,
        );

        transaction.set(notificationRef, {
          userId: builderId,
          projectId: builderId, // Use builderId as projectId for profile views
          type: "view",
          actorId: viewerId || "anonymous",
          actorName: viewerName || "Someone",
          actorAvatarUrl: viewerAvatarUrl || null,
          message,
          read: false,
          createdAt: FieldValue.serverTimestamp(),
          readAt: null,
          link: `/b/${handle}`,
          // View-specific metadata
          viewCount: newCount,
          viewDate: today,
        });

        transaction.update(aggregationRef, { notificationCreated: true });
      }
    });
  } catch (error) {
    // Non-blocking — log and move on
    logger.error("Failed to create view notification", error);
  }
}

/**
 * Build a human-readable notification message based on view count and viewer info.
 */
function buildViewNotificationMessage(
  viewCount: number,
  viewerName: string | null,
  viewerRole: string | null,
): string {
  // Single view with known viewer
  if (viewCount === 1 && viewerName) {
    const roleLabel = formatRole(viewerRole);
    return roleLabel
      ? `${viewerName} (${roleLabel}) viewed your profile`
      : `${viewerName} viewed your profile`;
  }

  // Single anonymous view
  if (viewCount === 1) {
    return "Someone viewed your profile";
  }

  // Multiple views
  const peopleWord = viewCount === 1 ? "person" : "people";
  return `${viewCount} ${peopleWord} viewed your profile today`;
}

/**
 * Format role for display (e.g., "employer" -> "Employer")
 */
function formatRole(role: string | null): string | null {
  if (!role) {
    return null;
  }

  // Known roles that indicate operator/employer interest
  const interestingRoles = [
    "employer",
    "recruiter",
    "partner",
    "admin",
    "organizer",
  ];
  if (interestingRoles.includes(role.toLowerCase())) {
    return role.charAt(0).toUpperCase() + role.slice(1).toLowerCase();
  }

  return null;
}

/**
 * Get today's view count for a builder (for display purposes).
 */
export async function getTodayViewCount(builderId: string): Promise<number> {
  try {
    const today = new Date().toISOString().split("T")[0]!;
    const aggregationId = `${builderId}_${today}`;
    const snap = await adminDb
      .collection(VIEW_AGGREGATION_COLLECTION)
      .doc(aggregationId)
      .get();

    if (!snap.exists) {
      return 0;
    }

    const data = snap.data() as ViewAggregation;
    return data.viewCount;
  } catch (error) {
    logger.error("Failed to get today's view count", error);
    return 0;
  }
}

/**
 * Get recent view aggregations for a builder (last 7 days).
 */
export async function getRecentViewAggregations(
  builderId: string,
  days = 7,
): Promise<ViewAggregation[]> {
  try {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    const startDateStr = startDate.toISOString().split("T")[0]!;

    const snap = await adminDb
      .collection(VIEW_AGGREGATION_COLLECTION)
      .where("builderId", "==", builderId)
      .where("date", ">=", startDateStr)
      .orderBy("date", "desc")
      .get();

    return snap.docs.map((doc) => doc.data() as ViewAggregation);
  } catch (error) {
    if (isMissingFirestoreIndex(error)) {
      logger.warn(
        "Profile view aggregations index is missing; returning empty trend data",
        error,
      );
      return [];
    }

    logger.error("Failed to get recent view aggregations", error);
    return [];
  }
}
