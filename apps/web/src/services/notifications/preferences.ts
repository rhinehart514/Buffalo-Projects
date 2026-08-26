// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// NOTIFICATION PREFERENCES
// Per-builder preference loading and template-to-category mapping.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import type { TemplateKey } from "./types";

import { adminDb } from "@/services/firebaseAdmin";
import type { NotificationPreference } from "@/types/domain";

// ── Template → preference-category mapping ─────────────────────────

export const TEMPLATE_PREFERENCE_MAP: Record<
  TemplateKey,
  {
    email?: keyof NotificationPreference["email"];
    transactional?: boolean;
  }
> = {
  "transactional.emailVerify": { transactional: true },
  "transactional.passwordReset": { transactional: true },
  "transactional.inviteOrg": { transactional: true },
  "vouch.thankYou": { email: "vouchRequests" },
  "vouch.received": { email: "vouchRequests" },
  "view.notification": { email: "viewNotifications" },
  "coach.draftsPending": { email: "coachDrafts" },
  "digest.weeklyBuilder": { email: "weeklyDigest" },
  "cohort.interestVerify": { transactional: true },
  "cohort.interestConfirmed": { transactional: true },
  "cohort.interestResubscribed": { transactional: true },
  "inbound.ack": { transactional: true },
};

// ── Preference loading ─────────────────────────────────────────────

export async function loadPreference(
  builderId: string,
): Promise<NotificationPreference | null> {
  const snap = await adminDb
    .collection("builders")
    .doc(builderId)
    .collection("notificationPrefs")
    .doc("default")
    .get();
  if (!snap.exists) {
    return null;
  }
  return snap.data() as NotificationPreference;
}
