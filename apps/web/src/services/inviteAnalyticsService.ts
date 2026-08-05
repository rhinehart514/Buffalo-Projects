// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BUFFALO PROJECTS — INVITE ANALYTICS SERVICE
// Server-side analytics for invite system (north star: invites per project)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { FieldValue } from "firebase-admin/firestore";

import { adminDb } from "@/services/firebaseAdmin";
import type { ProjectRole } from "@/types/domain";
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
