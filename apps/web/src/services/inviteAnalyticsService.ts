// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BUFFALO PROJECTS — INVITE ANALYTICS SERVICE
// Server-side analytics for invite system (north star: invites per project)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { FieldValue } from "firebase-admin/firestore";

import { adminDb } from "@/services/firebaseAdmin";
import type { ProjectRole } from "@/types/accelerator";
import { logger } from "@/utils/logger";

// ── Types ─────────────────────────────────────────────────────────────

export type InviteEventType =
  | "invite_sent"
  | "invite_accepted"
  | "invite_declined"
  | "invite_revoked";

export type InviteSource = "email" | "link";

export interface InviteEvent {
  event: InviteEventType;
  projectId: string;
  inviteId: string;
  role: ProjectRole;
  source: InviteSource;
  timestamp: Date;
  inviterId?: string;
  inviteeId?: string;
}

// ── Constants ─────────────────────────────────────────────────────────

const INVITE_EVENTS_COLLECTION = "invite_events";

// ── Tracking ──────────────────────────────────────────────────────────

/**
 * Track an invite event. Logs to console and persists to Firestore.
 */
export async function trackInviteEvent(event: InviteEvent): Promise<void> {
  // Log for immediate visibility
  logger.info(`[invite_analytics] ${event.event}`, {
    projectId: event.projectId,
    inviteId: event.inviteId,
    role: event.role,
    source: event.source,
  });

  // Persist to Firestore for querying
  try {
    await adminDb.collection(INVITE_EVENTS_COLLECTION).add({
      ...event,
      timestamp: FieldValue.serverTimestamp(),
      createdAt: FieldValue.serverTimestamp(),
    });
  } catch (error) {
    // Don't fail the invite operation if analytics fails
    logger.error("[invite_analytics] Failed to persist event", error);
  }
}

// ── Queries ───────────────────────────────────────────────────────────

export interface InviteMetrics {
  totalInvites: number;
  totalProjects: number;
  averageInvitesPerProject: number;
  bySource: {
    email: number;
    link: number;
  };
  byStatus: {
    sent: number;
    accepted: number;
    declined: number;
    revoked: number;
  };
}

/**
 * Compute invite metrics across all projects.
 * North star: average invites per project.
 */
export async function getInviteMetrics(): Promise<InviteMetrics> {
  const snapshot = await adminDb.collection(INVITE_EVENTS_COLLECTION).get();

  const projectInviteCounts = new Map<string, number>();
  let emailCount = 0;
  let linkCount = 0;
  let sentCount = 0;
  let acceptedCount = 0;
  let declinedCount = 0;
  let revokedCount = 0;

  for (const doc of snapshot.docs) {
    const data = doc.data();
    const event = data["event"] as InviteEventType;
    const projectId = data["projectId"] as string;
    const source = data["source"] as InviteSource;

    // Count invites per project (only count sent events)
    if (event === "invite_sent") {
      projectInviteCounts.set(
        projectId,
        (projectInviteCounts.get(projectId) ?? 0) + 1,
      );

      // Source breakdown
      if (source === "email") {
        emailCount++;
      } else {
        linkCount++;
      }

      sentCount++;
    } else if (event === "invite_accepted") {
      acceptedCount++;
    } else if (event === "invite_declined") {
      declinedCount++;
    } else if (event === "invite_revoked") {
      revokedCount++;
    }
  }

  const totalProjects = projectInviteCounts.size;
  const totalInvites = sentCount;
  const averageInvitesPerProject =
    totalProjects > 0 ? totalInvites / totalProjects : 0;

  return {
    totalInvites,
    totalProjects,
    averageInvitesPerProject,
    bySource: {
      email: emailCount,
      link: linkCount,
    },
    byStatus: {
      sent: sentCount,
      accepted: acceptedCount,
      declined: declinedCount,
      revoked: revokedCount,
    },
  };
}

/**
 * Get invite metrics for a specific project.
 */
export async function getProjectInviteMetrics(projectId: string): Promise<{
  totalSent: number;
  accepted: number;
  declined: number;
  revoked: number;
  pending: number;
  conversionRate: number;
}> {
  const snapshot = await adminDb
    .collection(INVITE_EVENTS_COLLECTION)
    .where("projectId", "==", projectId)
    .get();

  let sent = 0;
  let accepted = 0;
  let declined = 0;
  let revoked = 0;

  for (const doc of snapshot.docs) {
    const event = doc.data()["event"] as InviteEventType;

    if (event === "invite_sent") {
      sent++;
    } else if (event === "invite_accepted") {
      accepted++;
    } else if (event === "invite_declined") {
      declined++;
    } else if (event === "invite_revoked") {
      revoked++;
    }
  }

  const pending = sent - accepted - declined - revoked;
  const conversionRate = sent > 0 ? accepted / sent : 0;

  return {
    totalSent: sent,
    accepted,
    declined,
    revoked,
    pending,
    conversionRate,
  };
}
