// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// NOTIFICATION PREFERENCES
// Per-builder preference loading, template-to-category mapping, and
// quiet-hours evaluation.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import type { TemplateKey } from "./templates";

import { adminDb } from "@/services/firebaseAdmin";
import type { NotificationPreference } from "@/types/accelerator";

// ── Template → preference-category mapping ─────────────────────────

export const TEMPLATE_PREFERENCE_MAP: Record<
  TemplateKey,
  {
    email?: keyof NotificationPreference["email"];
    sms?: keyof NotificationPreference["sms"];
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
  "follow.builderShipped": { email: "follows" },
  "digest.weeklyBuilder": { email: "weeklyDigest" },
  "inbound.ack": { transactional: true },
};

// ── Quiet hours ────────────────────────────────────────────────────

export interface QuietHoursResult {
  isQuiet: boolean;
  /** When quiet hours end, as a Date. Only set if isQuiet is true. */
  quietEndsAt?: Date;
}

export function checkQuietHours(
  prefs: NotificationPreference,
): QuietHoursResult {
  if (!prefs.quietHours?.start || !prefs.quietHours?.end) {
    return { isQuiet: false };
  }
  try {
    const tz = prefs.quietHours.timezone || "America/New_York";
    const now = new Date();
    const fmt = new Intl.DateTimeFormat("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: tz,
    });
    const parts = fmt.formatToParts(now);
    const hh = parts.find((p) => p.type === "hour")?.value ?? "00";
    const mm = parts.find((p) => p.type === "minute")?.value ?? "00";
    const nowMins = parseInt(hh, 10) * 60 + parseInt(mm, 10);

    const startParts = prefs.quietHours.start.split(":").map(Number);
    const endParts = prefs.quietHours.end.split(":").map(Number);
    const startH = startParts[0] ?? 0;
    const startM = startParts[1] ?? 0;
    const endH = endParts[0] ?? 0;
    const endM = endParts[1] ?? 0;
    const startMins = startH * 60 + startM;
    const endMins = endH * 60 + endM;

    let isQuiet = false;
    if (startMins <= endMins) {
      isQuiet = nowMins >= startMins && nowMins < endMins;
    } else {
      // Overnight range: 22:00-07:00
      isQuiet = nowMins >= startMins || nowMins < endMins;
    }

    if (!isQuiet) {
      return { isQuiet: false };
    }

    // Calculate when quiet hours end in UTC
    // Get today's date in the user's timezone
    const dateFmt = new Intl.DateTimeFormat("en-US", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      timeZone: tz,
    });
    const dateParts = dateFmt.formatToParts(now);
    const year = dateParts.find((p) => p.type === "year")?.value ?? "2024";
    const month = dateParts.find((p) => p.type === "month")?.value ?? "01";
    const day = dateParts.find((p) => p.type === "day")?.value ?? "01";

    // Construct end time in user's timezone
    const endTimeStr = `${year}-${month}-${day}T${prefs.quietHours.end}:00`;
    let quietEndsAt = new Date(
      new Date(endTimeStr).toLocaleString("en-US", { timeZone: tz }),
    );

    // If end time is earlier than start time, quiet hours cross midnight
    // and end time is tomorrow
    if (endMins < startMins) {
      quietEndsAt = new Date(quietEndsAt.getTime() + 24 * 60 * 60 * 1000);
    }

    // If calculated end is in the past (edge case), add a day
    if (quietEndsAt <= now) {
      quietEndsAt = new Date(quietEndsAt.getTime() + 24 * 60 * 60 * 1000);
    }

    return { isQuiet: true, quietEndsAt };
  } catch {
    return { isQuiet: false };
  }
}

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
