import { FieldValue } from "firebase-admin/firestore";

import { adminDb } from "@/services/firebaseAdmin";
import { EMAIL_THEME as EMAIL } from "@/tokens/email";
import { getEmailConfig, getSiteUrl, isEmailConfigured } from "@/utils/env";
import { logger } from "@/utils/logger";

// ── Types ──────────────────────────────────────────────────────────

export type ViewNotificationFrequency = "instant" | "daily" | "weekly";

interface BuilderViewData {
  builderId: string;
  handle: string;
  email: string;
  displayName?: string;
  viewNotifications?: boolean;
  viewNotificationFrequency?: ViewNotificationFrequency;
}

// ── Rate limiting ──────────────────────────────────────────────────

const NOTIFICATION_LOG_COLLECTION = "view_notification_log";

/**
 * Returns true if the builder should receive a view notification right now.
 *
 * Rules:
 * - Builder has viewNotifications enabled (defaults true for new builders)
 * - At most one notification per calendar day (UTC) per builder
 * - First view ever always notifies
 * - After that, batches into "today's views" count via the log doc
 */
async function shouldNotify(builderId: string): Promise<boolean> {
  const today = new Date().toISOString().split("T")[0]!;
  const logRef = adminDb
    .collection(NOTIFICATION_LOG_COLLECTION)
    .doc(`${builderId}_${today}`);

  const logSnap = await logRef.get();
  if (logSnap.exists) {
    // Already notified today
    return false;
  }

  return true;
}

/**
 * Count today's views for a handle so the email can say "viewed N times today."
 */
async function getTodayViewCount(handle: string): Promise<number> {
  const today = new Date().toISOString().split("T")[0]!;
  const snap = await adminDb
    .collection("page_views")
    .where("handle", "==", handle)
    .where("date", "==", today)
    .get();

  return snap.size;
}

// ── Email ──────────────────────────────────────────────────────────

const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

function buildViewEmailHtml(
  displayName: string | undefined,
  handle: string,
  viewCount: number,
): string {
  const siteUrl = getSiteUrl();
  const profileUrl = `${siteUrl}/b/${encodeURIComponent(handle)}`;
  const salutation = displayName ? `Hi ${escapeHtml(displayName)},` : "Hi,";
  const timesWord = viewCount === 1 ? "time" : "times";

  return `
    <div style="font-family: 'Geist Sans', system-ui, -apple-system, sans-serif; color: ${EMAIL.text.primary}; line-height: 1.6;">
      <p>${salutation}</p>
      <p>Your Buffalo profile was viewed <strong>${viewCount}</strong> ${timesWord} today.</p>
      <p>Keep building — your work is getting seen.</p>
      <p>
        <a href="${profileUrl}" style="display: inline-block; padding: 10px 18px; background: ${EMAIL.primary}; color: ${EMAIL.text.onPrimary}; border-radius: 999px; text-decoration: none;">View your profile &rarr;</a>
      </p>
      <p style="margin-top: 24px; font-size: 13px; color: ${EMAIL.text.tertiary};">
        You're receiving this because view notifications are enabled in your Buffalo settings.
      </p>
    </div>
  `;
}

async function sendEmail(
  toEmail: string,
  subject: string,
  html: string,
): Promise<boolean> {
  const config = getEmailConfig();

  if (config.provider !== "resend") {
    logger.info(
      `Email provider "${config.provider}" is not configured for view notifications.`,
    );
    return false;
  }

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: `${config.fromName} <${config.fromEmail}>`,
        to: [toEmail],
        subject,
        html,
      }),
    });

    if (!response.ok) {
      const detail = await response.text();
      logger.warn("Resend view-notification email failed", detail);
      return false;
    }

    return true;
  } catch (error) {
    logger.error("Failed to send view notification email", error);
    return false;
  }
}

// ── Public API ─────────────────────────────────────────────────────

/**
 * Check whether a builder should be notified about views and, if so,
 * send the email. Designed to be called fire-and-forget from the
 * views endpoint: `void checkAndNotify(handle)`.
 *
 * Reads the builder doc, checks preferences and rate limit, sends email,
 * then writes a log entry so we don't double-notify today.
 */
export async function checkAndNotify(handle: string): Promise<void> {
  if (!isEmailConfigured()) {
    return;
  }

  try {
    // Look up the builder
    const builderSnap = await adminDb
      .collection("builders")
      .where("handle", "==", handle)
      .limit(1)
      .get();

    if (builderSnap.empty) {
      return;
    }

    const builderDoc = builderSnap.docs[0]!;
    const data = builderDoc.data() as BuilderViewData;
    const builderId = builderDoc.id;

    // Respect opt-out (defaults to true if field is missing)
    if (data.viewNotifications === false) {
      return;
    }

    if (!data.email) {
      return;
    }

    // Rate limit: one notification per day
    const shouldSend = await shouldNotify(builderId);
    if (!shouldSend) {
      return;
    }

    const viewCount = await getTodayViewCount(handle);
    if (viewCount === 0) {
      return;
    }

    const subject = "Someone viewed your work on Buffalo";
    const html = buildViewEmailHtml(data.displayName, handle, viewCount);

    const sent = await sendEmail(data.email, subject, html);

    if (sent) {
      // Record that we notified today so we don't repeat
      const today = new Date().toISOString().split("T")[0]!;
      await adminDb
        .collection(NOTIFICATION_LOG_COLLECTION)
        .doc(`${builderId}_${today}`)
        .set({
          builderId,
          handle,
          viewCount,
          sentAt: FieldValue.serverTimestamp(),
          date: today,
        });
    }
  } catch (error) {
    // Non-blocking — log and move on
    logger.error("View notification failed", error);
  }
}
