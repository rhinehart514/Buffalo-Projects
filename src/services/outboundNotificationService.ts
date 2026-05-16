// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// OUTBOUND NOTIFICATION SERVICE
// Per docs/specs/backend/12-notifications.md
// Preference checks, quiet hours, channel routing, delivery tracking.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { FieldValue } from "firebase-admin/firestore";

import { transporter, SMTP_FROM } from "@/services/emailTransport";
import { adminDb } from "@/services/firebaseAdmin";
import { EMAIL_THEME as EMAIL } from "@/tokens/email";
import type { NotificationPreference } from "@/types/accelerator";
import { logger } from "@/utils/logger";

// ── Types ──────────────────────────────────────────────────────────

export type Channel = "email" | "sms" | "push";

export type TemplateKey =
  // Transactional
  | "transactional.emailVerify"
  | "transactional.passwordReset"
  | "transactional.inviteCohort"
  | "transactional.inviteOrg"
  // Vouch
  | "vouch.thankYou"
  | "vouch.received"
  // Views
  | "view.notification"
  // Coach
  | "coach.draftsPending"
  // Cohort comms
  | "cohortComm.weekKickoff"
  | "cohortComm.midWeekCheckin"
  | "cohortComm.demoReminder"
  | "cohortComm.postCohortThanks"
  // Sponsor comms
  | "sponsorComm.initial"
  | "sponsorComm.reminder"
  | "sponsorComm.closeAsk"
  | "sponsorComm.thankYou"
  // Partner
  | "partner.rosterUpdate"
  | "partner.savedSearchDigest"
  // Digests
  | "digest.weeklyBuilder"
  | "digest.weeklyEmployer"
  | "digest.weeklyOrganizer"
  // Drift
  | "drift.nudgeBuilder"
  // Employment
  | "employment.introSent"
  | "employment.introReceived"
  // SMS-specific
  | "demoDay.reminder"
  | "inbound.ack";

export type TriggerKind =
  | "transactional"
  | "digest"
  | "cohortComm"
  | "sponsorComm"
  | "driftNudge"
  | "agentDraft";

export interface SendInput {
  channel: Channel;
  template: TemplateKey;
  recipients: {
    type: "builder" | "email" | "phone" | "cohort" | "pod";
    ids: string[];
  };
  data: Record<string, unknown>;
  triggerSource: {
    kind: TriggerKind;
    agentActionId?: string;
    organizerUid?: string;
  };
  scheduleAt?: Date;
  respectQuietHours?: boolean;
  bypassPreferences?: boolean;
}

export interface SendResult {
  queued: number;
  skipped: Array<{ recipientId: string; reason: string }>;
  deliveryIds: string[];
}

export type DeliveryStatus =
  | "queued"
  | "sending"
  | "sent"
  | "delivered"
  | "bounced"
  | "complained"
  | "failed"
  | "skipped";

export interface NotificationDelivery {
  id: string;
  channel: Channel;
  template: TemplateKey;
  to: string;
  recipientBuilderId?: string;
  triggerSource: SendInput["triggerSource"];
  status: DeliveryStatus;
  provider: "resend" | "smtp" | "twilio";
  providerMessageId?: string;
  attempts: number;
  queuedAt: Date;
  scheduledFor?: Date;
  sentAt?: Date;
  deliveredAt?: Date;
  failedAt?: Date;
  lastError?: string;
  skippedReason?: string;
  chapterId?: string;
  cohortId?: string;
}

export interface ScheduledNotification {
  id: string;
  channel: Channel;
  template: TemplateKey;
  to: string;
  recipientBuilderId?: string;
  triggerSource: SendInput["triggerSource"];
  data: Record<string, unknown>;
  scheduledFor: Date;
  reason: "quiet_hours" | "scheduled";
  createdAt: Date;
  processedAt?: Date;
  deliveryId?: string;
}

// ── Template category mapping ──────────────────────────────────────

const TEMPLATE_CATEGORY: Record<
  TemplateKey,
  {
    email?: keyof NotificationPreference["email"];
    sms?: keyof NotificationPreference["sms"];
    transactional?: boolean;
  }
> = {
  "transactional.emailVerify": { transactional: true },
  "transactional.passwordReset": { transactional: true },
  "transactional.inviteCohort": { transactional: true },
  "transactional.inviteOrg": { transactional: true },
  "vouch.thankYou": { email: "vouchRequests" },
  "vouch.received": { email: "vouchRequests" },
  "view.notification": { email: "viewNotifications" },
  "coach.draftsPending": { email: "coachDrafts" },
  "cohortComm.weekKickoff": { email: "podActivity" },
  "cohortComm.midWeekCheckin": { email: "podActivity" },
  "cohortComm.demoReminder": { email: "podActivity", sms: "demoDayReminder" },
  "cohortComm.postCohortThanks": { email: "podActivity" },
  "sponsorComm.initial": { transactional: true },
  "sponsorComm.reminder": { transactional: true },
  "sponsorComm.closeAsk": { transactional: true },
  "sponsorComm.thankYou": { transactional: true },
  "partner.rosterUpdate": { email: "weeklyDigest" },
  "partner.savedSearchDigest": { email: "weeklyDigest" },
  "digest.weeklyBuilder": { email: "weeklyDigest" },
  "digest.weeklyEmployer": { email: "weeklyDigest" },
  "digest.weeklyOrganizer": { email: "weeklyDigest" },
  "drift.nudgeBuilder": { email: "podActivity", sms: "driftNudge" },
  "employment.introSent": { email: "alumniNetwork" },
  "employment.introReceived": { transactional: true },
  "demoDay.reminder": { sms: "demoDayReminder" },
  "inbound.ack": { transactional: true },
};

// ── Quiet hours ────────────────────────────────────────────────────

interface QuietHoursResult {
  isQuiet: boolean;
  /** When quiet hours end, as a Date. Only set if isQuiet is true. */
  quietEndsAt?: Date;
}

function checkQuietHours(prefs: NotificationPreference): QuietHoursResult {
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

async function loadPreference(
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

// ── Bounce history check ───────────────────────────────────────────

async function hasHardBounce(address: string): Promise<boolean> {
  const snap = await adminDb
    .collection("bounceHistory")
    .where("address", "==", address.toLowerCase())
    .where("bounceType", "==", "hard")
    .limit(1)
    .get();
  return !snap.empty;
}

// ── Delivery record ────────────────────────────────────────────────

async function createDeliveryRecord(
  data: Omit<NotificationDelivery, "id" | "queuedAt" | "attempts">,
): Promise<string> {
  const ref = await adminDb.collection("notificationDeliveries").add({
    ...data,
    attempts: 0,
    queuedAt: FieldValue.serverTimestamp(),
  });
  return ref.id;
}

export async function updateDeliveryStatus(
  deliveryId: string,
  updates: Partial<NotificationDelivery>,
): Promise<void> {
  await adminDb
    .collection("notificationDeliveries")
    .doc(deliveryId)
    .update({
      ...updates,
      updatedAt: FieldValue.serverTimestamp(),
    });
}

export async function getDeliveryByProviderId(
  providerMessageId: string,
): Promise<{ id: string; data: NotificationDelivery } | null> {
  const snap = await adminDb
    .collection("notificationDeliveries")
    .where("providerMessageId", "==", providerMessageId)
    .limit(1)
    .get();
  if (snap.empty) {
    return null;
  }
  const doc = snap.docs[0];
  if (!doc) {
    return null;
  }
  return { id: doc.id, data: doc.data() as NotificationDelivery };
}

// ── Scheduled notification storage ─────────────────────────────────

async function scheduleNotification(opts: {
  channel: Channel;
  template: TemplateKey;
  to: string;
  recipientBuilderId?: string;
  triggerSource: SendInput["triggerSource"];
  data: Record<string, unknown>;
  scheduledFor: Date;
  reason: "quiet_hours" | "scheduled";
}): Promise<string> {
  const ref = await adminDb.collection("scheduledNotifications").add({
    channel: opts.channel,
    template: opts.template,
    to: opts.to,
    recipientBuilderId: opts.recipientBuilderId,
    triggerSource: opts.triggerSource,
    data: opts.data,
    scheduledFor: opts.scheduledFor,
    reason: opts.reason,
    createdAt: FieldValue.serverTimestamp(),
  });
  return ref.id;
}

/**
 * Process scheduled notifications that are ready to send.
 * Call this from a cron job that runs every 5-15 minutes.
 */
export async function processScheduledNotifications(): Promise<{
  processed: number;
  sent: number;
  failed: number;
}> {
  const stats = { processed: 0, sent: 0, failed: 0 };
  const now = new Date();

  // Get notifications scheduled for now or earlier
  const snap = await adminDb
    .collection("scheduledNotifications")
    .where("scheduledFor", "<=", now)
    .where("processedAt", "==", null)
    .limit(100)
    .get();

  for (const doc of snap.docs) {
    stats.processed++;
    const notification = doc.data() as Omit<ScheduledNotification, "id">;

    try {
      // Re-check quiet hours if this was scheduled due to quiet hours
      if (
        notification.reason === "quiet_hours" &&
        notification.recipientBuilderId
      ) {
        const prefs = await loadPreference(notification.recipientBuilderId);
        if (prefs) {
          const quietCheck = checkQuietHours(prefs);
          if (quietCheck.isQuiet && quietCheck.quietEndsAt) {
            // Still in quiet hours, reschedule
            await adminDb
              .collection("scheduledNotifications")
              .doc(doc.id)
              .update({
                scheduledFor: quietCheck.quietEndsAt,
              });
            continue;
          }
        }
      }

      // Render and send
      const rendered = renderTemplate(
        notification.template,
        notification.channel,
        notification.data,
      );

      const deliveryId = await createDeliveryRecord({
        channel: notification.channel,
        template: notification.template,
        to: notification.to,
        recipientBuilderId: notification.recipientBuilderId,
        triggerSource: notification.triggerSource,
        status: "queued",
        provider: notification.channel === "sms" ? "twilio" : "smtp",
        scheduledFor: notification.scheduledFor,
      });

      let sendResult: {
        success: boolean;
        messageId?: string;
        error?: string;
      };

      if (notification.channel === "email") {
        sendResult = await sendEmail(
          notification.to,
          rendered.subject ?? "Buffalo Notification",
          rendered.html,
          rendered.text,
        );
      } else if (notification.channel === "sms") {
        sendResult = await sendSms(
          notification.to,
          rendered.smsBody ?? rendered.text,
        );
      } else {
        sendResult = { success: false, error: "push_not_implemented" };
      }

      if (sendResult.success) {
        await updateDeliveryStatus(deliveryId, {
          status: "sent",
          sentAt: new Date(),
          providerMessageId: sendResult.messageId,
        });
        stats.sent++;
      } else {
        await updateDeliveryStatus(deliveryId, {
          status: "failed",
          failedAt: new Date(),
          lastError: sendResult.error,
        });
        stats.failed++;
      }

      // Mark as processed
      await adminDb.collection("scheduledNotifications").doc(doc.id).update({
        processedAt: FieldValue.serverTimestamp(),
        deliveryId,
      });
    } catch (err) {
      logger.error("scheduled notification processing failed", {
        id: doc.id,
        error: err,
      });
      stats.failed++;

      // Mark as processed with error to prevent infinite retries
      await adminDb
        .collection("scheduledNotifications")
        .doc(doc.id)
        .update({
          processedAt: FieldValue.serverTimestamp(),
          error: err instanceof Error ? err.message : String(err),
        });
    }
  }

  return stats;
}

// ── Bounce recording ───────────────────────────────────────────────

export async function recordBounce(opts: {
  address: string;
  channel: Channel;
  bounceType: "hard" | "soft" | "complaint";
  providerMessageId?: string;
  providerReason?: string;
  deliveryId: string;
}): Promise<void> {
  const autoDisabled =
    opts.bounceType === "hard" || opts.bounceType === "complaint";
  await adminDb.collection("bounceHistory").add({
    address: opts.address.toLowerCase(),
    channel: opts.channel,
    bounceType: opts.bounceType,
    providerMessageId: opts.providerMessageId,
    providerReason: opts.providerReason,
    deliveryId: opts.deliveryId,
    autoDisabled,
    occurredAt: FieldValue.serverTimestamp(),
    createdAt: FieldValue.serverTimestamp(),
  });

  // Auto-disable email for hard bounces/complaints
  if (autoDisabled && opts.channel === "email") {
    const builderSnap = await adminDb
      .collection("builders")
      .where("email", "==", opts.address.toLowerCase())
      .limit(1)
      .get();
    const firstDoc = builderSnap.docs[0];
    if (!builderSnap.empty && firstDoc) {
      const builderId = firstDoc.id;
      await adminDb
        .collection("builders")
        .doc(builderId)
        .collection("notificationPrefs")
        .doc("default")
        .set(
          {
            email: {
              weeklyDigest: false,
              viewNotifications: false,
              coachDrafts: false,
              podActivity: false,
              vouchRequests: false,
              alumniNetwork: false,
            },
            updatedAt: FieldValue.serverTimestamp(),
          },
          { merge: true },
        );
    }
  }
}

// ── SMS sending ────────────────────────────────────────────────────

async function sendSms(
  to: string,
  body: string,
): Promise<{ success: boolean; messageId?: string; error?: string }> {
  const accountSid = process.env["TWILIO_ACCOUNT_SID"];
  const authToken = process.env["TWILIO_AUTH_TOKEN"];
  const fromNumber = process.env["TWILIO_FROM_NUMBER"];
  if (!accountSid || !authToken || !fromNumber) {
    return { success: false, error: "SMS not configured" };
  }
  try {
    const auth = Buffer.from(`${accountSid}:${authToken}`).toString("base64");
    const form = new URLSearchParams({ To: to, From: fromNumber, Body: body });
    const res = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`,
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${auth}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: form,
      },
    );
    if (!res.ok) {
      const text = await res.text();
      return { success: false, error: `Twilio error: ${res.status} ${text}` };
    }
    const json = (await res.json()) as { sid?: string };
    return { success: true, messageId: json.sid };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

// ── Email sending ──────────────────────────────────────────────────

async function sendEmail(
  to: string,
  subject: string,
  html: string,
  text?: string,
): Promise<{ success: boolean; messageId?: string; error?: string }> {
  try {
    const info = await transporter.sendMail({
      from: SMTP_FROM,
      to,
      subject,
      html,
      text: text || html.replace(/<[^>]*>/g, ""),
    });
    return { success: true, messageId: info.messageId };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

// ── Template rendering ─────────────────────────────────────────────

interface RenderedTemplate {
  subject?: string;
  html: string;
  text: string;
  smsBody?: string;
}

const stringifyTemplateValue = (value: unknown): string => {
  if (value == null) {
    return "";
  }
  if (
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean" ||
    typeof value === "bigint"
  ) {
    return String(value);
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  return "";
};

const escapeHtml = (value: unknown): string =>
  stringifyTemplateValue(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const emailWrapper = (content: string): string => `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Buffalo Projects</title>
</head>
<body style="margin: 0; padding: 0; background-color: ${EMAIL.background}; font-family: 'Geist Sans', system-ui, -apple-system, sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: ${EMAIL.background};">
    <tr>
      <td align="center" style="padding: 40px 20px;">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="background-color: ${EMAIL.surface}; border: 1px solid ${EMAIL.border}; border-radius: 20px;">
          <tr>
            <td style="padding: 32px;">
              ${content}
            </td>
          </tr>
        </table>
        <table role="presentation" width="600" cellspacing="0" cellpadding="0">
          <tr>
            <td style="padding: 24px 0; text-align: center; color: ${EMAIL.text.tertiary}; font-size: 12px;">
              Buffalo Projects &bull; Build in public<br>
              <a href="https://buffaloprojects.com/settings/notifications" style="color: ${EMAIL.text.tertiary};">Manage notification preferences</a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

const buttonStyle =
  "display: inline-block; padding: 12px 24px; background-color: ${EMAIL.primary}; color: ${EMAIL.text.onPrimary}; text-decoration: none; border-radius: 12px; font-weight: 500;";

/** Safe accessor for template data - returns escaped string or empty */
const get = (data: Record<string, unknown>, key: string): string =>
  escapeHtml(data[key]);

/** Safe accessor for template data - returns raw value for text templates */
const raw = (data: Record<string, unknown>, key: string): string =>
  stringifyTemplateValue(data[key]);

/** Safe accessor for numbers */
const num = (data: Record<string, unknown>, key: string): number =>
  Number(data[key]) || 0;

const TEMPLATE_RENDERERS: Record<
  TemplateKey,
  (data: Record<string, unknown>) => RenderedTemplate
> = {
  // ── Transactional ────────────────────────────────────────────────
  "transactional.emailVerify": (data) => ({
    subject: "Verify your email for Buffalo Projects",
    html: emailWrapper(`
      <h1 style="color: ${EMAIL.text.primary}; margin: 0 0 16px;">Verify your email</h1>
      <p style="color: ${EMAIL.text.secondary}; margin: 0 0 24px;">Click below to verify your email address and get started.</p>
      <a href="${get(data, "verifyUrl")}" style="${buttonStyle}">Verify Email</a>
      <p style="color: ${EMAIL.text.tertiary}; margin: 24px 0 0; font-size: 13px;">If you didn't create an account, you can ignore this email.</p>
    `),
    text: `Verify your email for Buffalo Projects: ${raw(data, "verifyUrl")}`,
  }),

  "transactional.passwordReset": (data) => ({
    subject: "Reset your Buffalo Projects password",
    html: emailWrapper(`
      <h1 style="color: ${EMAIL.text.primary}; margin: 0 0 16px;">Reset your password</h1>
      <p style="color: ${EMAIL.text.secondary}; margin: 0 0 24px;">Click below to set a new password. This link expires in 1 hour.</p>
      <a href="${get(data, "resetUrl")}" style="${buttonStyle}">Reset Password</a>
      <p style="color: ${EMAIL.text.tertiary}; margin: 24px 0 0; font-size: 13px;">If you didn't request this, you can ignore this email.</p>
    `),
    text: `Reset your Buffalo Projects password: ${raw(data, "resetUrl")}`,
  }),

  "transactional.inviteCohort": (data) => ({
    subject: `You're invited to join ${get(data, "cohortName")} on Buffalo`,
    html: emailWrapper(`
      <h1 style="color: ${EMAIL.text.primary}; margin: 0 0 16px;">You're invited to join ${get(data, "cohortName")}</h1>
      <p style="color: ${EMAIL.text.secondary}; margin: 0 0 24px;">${get(data, "inviterName")} invited you to join the cohort. Accept to start building.</p>
      <a href="${get(data, "acceptUrl")}" style="${buttonStyle}">Accept Invite</a>
    `),
    text: `${raw(data, "inviterName")} invited you to join ${raw(data, "cohortName")}: ${raw(data, "acceptUrl")}`,
  }),

  "transactional.inviteOrg": (data) => ({
    subject: `You're invited to join ${get(data, "orgName")} on Buffalo`,
    html: emailWrapper(`
      <h1 style="color: ${EMAIL.text.primary}; margin: 0 0 16px;">You're invited to ${get(data, "orgName")}</h1>
      <p style="color: ${EMAIL.text.secondary}; margin: 0 0 24px;">${get(data, "inviterName")} invited you to join their organization on Buffalo Projects.</p>
      <a href="${get(data, "acceptUrl")}" style="${buttonStyle}">Accept Invite</a>
    `),
    text: `${raw(data, "inviterName")} invited you to join ${raw(data, "orgName")}: ${raw(data, "acceptUrl")}`,
  }),

  // Vouch
  "vouch.thankYou": (data) => ({
    subject: `Thanks for vouching for ${get(data, "builderName")}`,
    html: emailWrapper(`
      <h1 style="color: ${EMAIL.text.primary}; margin: 0 0 16px;">Thank you for your vouch</h1>
      <p style="color: ${EMAIL.text.secondary}; margin: 0 0 24px;">Your vouch for ${get(data, "builderName")} means a lot. Vouches help builders get seen by employers and collaborators.</p>
      <a href="${get(data, "profileUrl")}" style="${buttonStyle}">View ${get(data, "builderName")}'s Profile</a>
    `),
    text: `Thanks for vouching for ${raw(data, "builderName")}. View their profile: ${raw(data, "profileUrl")}`,
  }),

  "vouch.received": (data) => ({
    subject: `${get(data, "voucherName")} vouched for you`,
    html: emailWrapper(`
      <h1 style="color: ${EMAIL.text.primary}; margin: 0 0 16px;">You received a vouch</h1>
      <p style="color: ${EMAIL.text.secondary}; margin: 0 0 8px;">${get(data, "voucherName")} vouched for your work:</p>
      <blockquote style="margin: 0 0 24px; padding: 16px; background: ${EMAIL.surfaceElevated}; border-left: 3px solid ${EMAIL.primary}; border-radius: 8px; color: ${EMAIL.text.primary}; font-style: italic;">
        "${get(data, "vouchMessage")}"
      </blockquote>
      <a href="${get(data, "profileUrl")}" style="${buttonStyle}">View Your Profile</a>
    `),
    text: `${raw(data, "voucherName")} vouched for you: "${raw(data, "vouchMessage")}"`,
  }),

  // ── Views ────────────────────────────────────────────────────────
  "view.notification": (data) => ({
    subject: "Someone viewed your work on Buffalo",
    html: emailWrapper(`
      <h1 style="color: ${EMAIL.text.primary}; margin: 0 0 16px;">Your work is getting seen</h1>
      <p style="color: ${EMAIL.text.secondary}; margin: 0 0 24px;">Your Buffalo profile was viewed ${get(data, "viewCount")} time${num(data, "viewCount") === 1 ? "" : "s"} today.</p>
      <a href="${get(data, "profileUrl")}" style="${buttonStyle}">View Your Profile</a>
    `),
    text: `Your Buffalo profile was viewed ${raw(data, "viewCount")} times today: ${raw(data, "profileUrl")}`,
  }),

  // ── Coach ────────────────────────────────────────────────────────
  "coach.draftsPending": (data) => ({
    subject: `${get(data, "draftCount")} draft${num(data, "draftCount") === 1 ? "" : "s"} ready for review`,
    html: emailWrapper(`
      <h1 style="color: ${EMAIL.text.primary}; margin: 0 0 16px;">Drafts ready for review</h1>
      <p style="color: ${EMAIL.text.secondary}; margin: 0 0 24px;">Your AI coach prepared ${get(data, "draftCount")} communication draft${num(data, "draftCount") === 1 ? "" : "s"} for your review.</p>
      <a href="${get(data, "dashboardUrl")}" style="${buttonStyle}">Review Drafts</a>
    `),
    text: `${raw(data, "draftCount")} drafts ready for review: ${raw(data, "dashboardUrl")}`,
  }),

  // ── Cohort Comms ─────────────────────────────────────────────────
  "cohortComm.weekKickoff": (data) => ({
    subject: `Week ${get(data, "weekNumber")} kickoff`,
    html: emailWrapper(`
      <h1 style="color: ${EMAIL.text.primary}; margin: 0 0 16px;">Week ${get(data, "weekNumber")} is here</h1>
      <p style="color: ${EMAIL.text.secondary}; margin: 0 0 24px;">${get(data, "message")}</p>
      ${data["focusAreas"] ? `<p style="color: ${EMAIL.text.secondary}; margin: 0 0 24px;"><strong style="color: ${EMAIL.text.primary};">Focus:</strong> ${get(data, "focusAreas")}</p>` : ""}
      <a href="${get(data, "dashboardUrl")}" style="${buttonStyle}">Go to Dashboard</a>
    `),
    text: `Week ${raw(data, "weekNumber")} kickoff: ${raw(data, "message")}`,
  }),

  "cohortComm.midWeekCheckin": (data) => ({
    subject: "Mid-week check-in",
    html: emailWrapper(`
      <h1 style="color: ${EMAIL.text.primary}; margin: 0 0 16px;">How's the week going?</h1>
      <p style="color: ${EMAIL.text.secondary}; margin: 0 0 24px;">${get(data, "message")}</p>
      <a href="${get(data, "updateUrl")}" style="${buttonStyle}">Post an Update</a>
    `),
    text: `Mid-week check-in: ${raw(data, "message")}`,
  }),

  "cohortComm.demoReminder": (data) => ({
    subject: `Demo day ${get(data, "timeUntil")}`,
    html: emailWrapper(`
      <h1 style="color: ${EMAIL.text.primary}; margin: 0 0 16px;">Demo day is ${get(data, "timeUntil")}</h1>
      <p style="color: ${EMAIL.text.secondary}; margin: 0 0 24px;">Time to show what you've built. Make sure your profile project is updated and your demo is ready.</p>
      <a href="${get(data, "projectUrl")}" style="${buttonStyle}">Update Your Project</a>
    `),
    text: `Demo day is ${raw(data, "timeUntil")}. Update your project: ${raw(data, "projectUrl")}`,
    smsBody: `Buffalo Demo Day is ${raw(data, "timeUntil")}! Make sure your project is ready.`,
  }),

  "cohortComm.postCohortThanks": (data) => ({
    subject: "Congrats on finishing the cohort",
    html: emailWrapper(`
      <h1 style="color: ${EMAIL.text.primary}; margin: 0 0 16px;">You did it</h1>
      <p style="color: ${EMAIL.text.secondary}; margin: 0 0 24px;">Congrats on completing ${get(data, "cohortName")}. You're now part of the Buffalo alumni network.</p>
      <p style="color: ${EMAIL.text.secondary}; margin: 0 0 24px;">${get(data, "message")}</p>
      <a href="${get(data, "alumniUrl")}" style="${buttonStyle}">Explore Alumni Network</a>
    `),
    text: `Congrats on completing ${raw(data, "cohortName")}! ${raw(data, "message")}`,
  }),

  // ── Sponsor Comms ────────────────────────────────────────────────
  "sponsorComm.initial": (data) => ({
    subject: `${get(data, "chapterName")} sponsorship opportunity`,
    html: emailWrapper(`
      <h1 style="color: ${EMAIL.text.primary}; margin: 0 0 16px;">Partner with ${get(data, "chapterName")}</h1>
      <p style="color: ${EMAIL.text.secondary}; margin: 0 0 24px;">${get(data, "message")}</p>
      <a href="${get(data, "learnMoreUrl")}" style="${buttonStyle}">Learn More</a>
    `),
    text: `${raw(data, "chapterName")} sponsorship: ${raw(data, "message")}`,
  }),

  "sponsorComm.reminder": (data) => ({
    subject: `Following up: ${get(data, "chapterName")} sponsorship`,
    html: emailWrapper(`
      <h1 style="color: ${EMAIL.text.primary}; margin: 0 0 16px;">Quick follow-up</h1>
      <p style="color: ${EMAIL.text.secondary}; margin: 0 0 24px;">${get(data, "message")}</p>
      <a href="${get(data, "learnMoreUrl")}" style="${buttonStyle}">View Details</a>
    `),
    text: `Following up on ${raw(data, "chapterName")} sponsorship: ${raw(data, "message")}`,
  }),

  "sponsorComm.closeAsk": (data) => ({
    subject: `${get(data, "chapterName")} partnership decision`,
    html: emailWrapper(`
      <h1 style="color: ${EMAIL.text.primary}; margin: 0 0 16px;">Ready to partner?</h1>
      <p style="color: ${EMAIL.text.secondary}; margin: 0 0 24px;">${get(data, "message")}</p>
      <a href="${get(data, "commitUrl")}" style="${buttonStyle}">Confirm Partnership</a>
    `),
    text: `${raw(data, "chapterName")} partnership: ${raw(data, "message")}`,
  }),

  "sponsorComm.thankYou": (data) => ({
    subject: `Thank you for sponsoring ${get(data, "chapterName")}`,
    html: emailWrapper(`
      <h1 style="color: ${EMAIL.text.primary}; margin: 0 0 16px;">Thank you</h1>
      <p style="color: ${EMAIL.text.secondary}; margin: 0 0 24px;">Your sponsorship of ${get(data, "chapterName")} makes a real difference for builders. ${get(data, "message")}</p>
      <a href="${get(data, "sponsorPortalUrl")}" style="${buttonStyle}">Sponsor Portal</a>
    `),
    text: `Thank you for sponsoring ${raw(data, "chapterName")}. ${raw(data, "message")}`,
  }),

  // ── Partner ──────────────────────────────────────────────────────
  "partner.rosterUpdate": (data) => ({
    subject: "Builder roster updated",
    html: emailWrapper(`
      <h1 style="color: ${EMAIL.text.primary}; margin: 0 0 16px;">Roster update</h1>
      <p style="color: ${EMAIL.text.secondary}; margin: 0 0 24px;">${get(data, "newBuilderCount")} new builder${num(data, "newBuilderCount") === 1 ? "" : "s"} added to the roster this week.</p>
      <a href="${get(data, "rosterUrl")}" style="${buttonStyle}">View Roster</a>
    `),
    text: `${raw(data, "newBuilderCount")} new builders added to the roster: ${raw(data, "rosterUrl")}`,
  }),

  "partner.savedSearchDigest": (data) => ({
    subject: `${get(data, "matchCount")} new matches for your saved search`,
    html: emailWrapper(`
      <h1 style="color: ${EMAIL.text.primary}; margin: 0 0 16px;">New matches found</h1>
      <p style="color: ${EMAIL.text.secondary}; margin: 0 0 24px;">Your saved search "${get(data, "searchName")}" found ${get(data, "matchCount")} new match${num(data, "matchCount") === 1 ? "" : "es"}.</p>
      <a href="${get(data, "searchUrl")}" style="${buttonStyle}">View Matches</a>
    `),
    text: `${raw(data, "matchCount")} new matches for "${raw(data, "searchName")}": ${raw(data, "searchUrl")}`,
  }),

  // ── Digests ──────────────────────────────────────────────────────
  "digest.weeklyBuilder": (data) => {
    const viewCount = num(data, "viewCount");
    const vouchCount = num(data, "vouchCount");
    const viewSection =
      viewCount > 0
        ? `<p style="color: ${EMAIL.text.primary}; margin: 0 0 8px;"><strong>${get(data, "viewCount")}</strong> <span style="color: ${EMAIL.text.secondary};">profile view${viewCount === 1 ? "" : "s"}</span></p>`
        : "";
    const vouchSection =
      vouchCount > 0
        ? `<p style="color: ${EMAIL.text.primary}; margin: 0 0 8px;"><strong>${get(data, "vouchCount")}</strong> <span style="color: ${EMAIL.text.secondary};">new vouch${vouchCount === 1 ? "" : "es"}</span></p>`
        : "";

    return {
      subject: `Your week in review`,
      html: emailWrapper(`
        <h1 style="color: ${EMAIL.text.primary}; margin: 0 0 16px;">Hi ${get(data, "builderName")},</h1>
        <p style="color: ${EMAIL.text.secondary}; margin: 0 0 24px;">Here's your Buffalo weekly summary:</p>
        <div style="padding: 16px; background: ${EMAIL.surfaceElevated}; border-radius: 12px; margin: 0 0 24px;">
          ${viewSection}
          ${vouchSection}
          ${!viewSection && !vouchSection ? '<p style="color: ${EMAIL.text.secondary}; margin: 0;">Keep building — your work will get noticed.</p>' : ""}
        </div>
        <a href="${get(data, "profileUrl")}" style="${buttonStyle}">View Your Profile</a>
      `),
      text: `Hi ${raw(data, "builderName")}, this week: ${raw(data, "viewCount")} views, ${raw(data, "vouchCount")} vouches. ${raw(data, "profileUrl")}`,
    };
  },

  "digest.weeklyEmployer": (data) => {
    const newAlumni = data["newAlumni"];
    const alumniList = Array.isArray(newAlumni)
      ? (
          newAlumni as Array<{
            name: string;
            handle: string;
            oneLiner?: string;
          }>
        )
          .slice(0, 5)
          .map(
            (a) => `
            <div style="padding: 12px 0; border-bottom: 1px solid ${EMAIL.divider};">
              <p style="color: ${EMAIL.text.primary}; margin: 0; font-weight: 500;">${escapeHtml(a.name)}</p>
              ${a.oneLiner ? `<p style="color: ${EMAIL.text.secondary}; margin: 4px 0 0; font-size: 14px;">${escapeHtml(a.oneLiner)}</p>` : ""}
            </div>
          `,
          )
          .join("")
      : "";

    return {
      subject: `${get(data, "newAlumniCount")} new builders open to opportunities`,
      html: emailWrapper(`
        <h1 style="color: ${EMAIL.text.primary}; margin: 0 0 16px;">Weekly talent digest</h1>
        <p style="color: ${EMAIL.text.secondary}; margin: 0 0 24px;">${get(data, "newAlumniCount")} new Buffalo alumni are open to hiring opportunities.</p>
        ${alumniList ? `<div style="margin: 0 0 24px;">${alumniList}</div>` : ""}
        <a href="https://buffaloprojects.com/talent" style="${buttonStyle}">View All Talent</a>
      `),
      text: `${raw(data, "newAlumniCount")} new builders open to opportunities. View at https://buffaloprojects.com/talent`,
    };
  },

  "digest.weeklyOrganizer": (data) => {
    const driftWarning =
      num(data, "driftRate") > 30
        ? `<p style="color: ${EMAIL.warning}; margin: 0 0 8px;">Drift rate is high — yellow/red builders match your roster scorecard. Reach out with milestones or evidence gaps in mind.</p>`
        : "";

    return {
      subject: `${get(data, "chapterName")} weekly organizer digest`,
      html: emailWrapper(`
        <h1 style="color: ${EMAIL.text.primary}; margin: 0 0 16px;">${get(data, "chapterName")} this week</h1>
        <div style="padding: 16px; background: ${EMAIL.surfaceElevated}; border-radius: 12px; margin: 0 0 24px;">
          <p style="color: ${EMAIL.text.primary}; margin: 0 0 8px;"><strong>${get(data, "totalBuilders")}</strong> <span style="color: ${EMAIL.text.secondary};">builders on active cohort rosters</span></p>
          <p style="color: ${EMAIL.text.primary}; margin: 0 0 8px;"><strong>${get(data, "driftingBuilders")}</strong> <span style="color: ${EMAIL.text.secondary};">yellow or red drift (${get(data, "driftRate")}%)</span></p>
          ${driftWarning}
          <p style="color: ${EMAIL.text.primary}; margin: 0 0 8px;"><strong>${get(data, "pendingComms")}</strong> <span style="color: ${EMAIL.text.secondary};">pending comms</span></p>
          <p style="color: ${EMAIL.text.primary}; margin: 0;"><strong>${get(data, "pendingSponsors")}</strong> <span style="color: ${EMAIL.text.secondary};">sponsor follow-ups</span></p>
        </div>
        <a href="${get(data, "dashboardUrl")}" style="${buttonStyle}">Open Dashboard</a>
      `),
      text: `${raw(data, "chapterName")}: ${raw(data, "totalBuilders")} roster builders, ${raw(data, "driftingBuilders")} yellow/red drift, ${raw(data, "pendingComms")} pending comms. ${raw(data, "dashboardUrl")}`,
    };
  },

  // ── Drift ────────────────────────────────────────────────────────
  "drift.nudgeBuilder": (data) => ({
    subject: "We miss you on Buffalo",
    html: emailWrapper(`
      <h1 style="color: ${EMAIL.text.primary}; margin: 0 0 16px;">Hey ${get(data, "builderName")},</h1>
      <p style="color: ${EMAIL.text.secondary}; margin: 0 0 24px;">It's been a bit since you posted an update. Even small progress counts — share what you're working on.</p>
      <a href="${get(data, "updateUrl")}" style="${buttonStyle}">Post an Update</a>
    `),
    text: `Hey ${raw(data, "builderName")}, we miss you! Post an update: ${raw(data, "updateUrl")}`,
    smsBody: `Hey ${raw(data, "builderName")}, it's been a while. Post an update on Buffalo when you get a chance!`,
  }),

  // ── Employment ───────────────────────────────────────────────────
  "employment.introSent": (data) => ({
    subject: `Intro sent to ${get(data, "employerName")}`,
    html: emailWrapper(`
      <h1 style="color: ${EMAIL.text.primary}; margin: 0 0 16px;">Intro sent</h1>
      <p style="color: ${EMAIL.text.secondary}; margin: 0 0 24px;">We sent an introduction to ${get(data, "employerName")} on your behalf. They'll reach out if interested.</p>
      <a href="${get(data, "profileUrl")}" style="${buttonStyle}">View Your Profile</a>
    `),
    text: `Intro sent to ${raw(data, "employerName")}. They'll reach out if interested.`,
  }),

  "employment.introReceived": (data) => ({
    subject: `${get(data, "builderName")} is interested in opportunities`,
    html: emailWrapper(`
      <h1 style="color: ${EMAIL.text.primary}; margin: 0 0 16px;">New candidate intro</h1>
      <p style="color: ${EMAIL.text.secondary}; margin: 0 0 24px;">${get(data, "builderName")} is a Buffalo builder interested in opportunities at ${get(data, "companyName")}.</p>
      ${data["oneLiner"] ? `<p style="color: ${EMAIL.text.primary}; margin: 0 0 24px;">"${get(data, "oneLiner")}"</p>` : ""}
      <a href="${get(data, "profileUrl")}" style="${buttonStyle}">View Profile</a>
    `),
    text: `${raw(data, "builderName")} is interested in opportunities at ${raw(data, "companyName")}. View profile: ${raw(data, "profileUrl")}`,
  }),

  // ── SMS-specific ─────────────────────────────────────────────────
  "demoDay.reminder": (data) => ({
    subject: "Demo day reminder",
    html: emailWrapper(`
      <h1 style="color: ${EMAIL.text.primary}; margin: 0 0 16px;">Demo day is ${get(data, "timeUntil")}</h1>
      <p style="color: ${EMAIL.text.secondary}; margin: 0 0 24px;">Make sure your demo is ready!</p>
    `),
    text: `Demo day is ${raw(data, "timeUntil")}. Make sure your demo is ready!`,
    smsBody: `Buffalo Demo Day is ${raw(data, "timeUntil")}! Make sure you're ready to present.`,
  }),

  "inbound.ack": (_data) => ({
    subject: "We got your message",
    html: emailWrapper(`
      <h1 style="color: ${EMAIL.text.primary}; margin: 0 0 16px;">Message received</h1>
      <p style="color: ${EMAIL.text.secondary}; margin: 0 0 24px;">Thanks for reaching out. We'll get back to you soon.</p>
    `),
    text: `Thanks for your message. We'll get back to you soon.`,
    smsBody: `Got your message! We'll follow up soon. - Buffalo`,
  }),
};

function renderTemplate(
  template: TemplateKey,
  _channel: Channel,
  data: Record<string, unknown>,
): RenderedTemplate {
  const renderer = TEMPLATE_RENDERERS[template];
  return renderer(data);
}

// ── Main send function ─────────────────────────────────────────────

export async function send(input: SendInput): Promise<SendResult> {
  const result: SendResult = { queued: 0, skipped: [], deliveryIds: [] };
  const templateConfig = TEMPLATE_CATEGORY[input.template];
  const isTransactional =
    templateConfig?.transactional || input.bypassPreferences;

  // Resolve recipient list
  let recipientIds = input.recipients.ids;
  if (input.recipients.type === "cohort") {
    // Expand cohort to builder IDs
    const cohortId = recipientIds[0];
    const buildersSnap = await adminDb
      .collection("builders")
      .where("cohortId", "==", cohortId)
      .where("status", "==", "active")
      .get();
    recipientIds = buildersSnap.docs.map((d) => d.id);
  } else if (input.recipients.type === "pod") {
    const podId = recipientIds[0];
    if (podId) {
      const podSnap = await adminDb.collection("pods").doc(podId).get();
      const pod = podSnap.data();
      recipientIds = (pod?.["memberIds"] as string[]) ?? [];
    }
  }

  for (const recipientId of recipientIds) {
    let address: string | undefined;
    let builderId: string | undefined;

    if (input.recipients.type === "email") {
      address = recipientId;
    } else if (input.recipients.type === "phone") {
      address = recipientId;
    } else {
      // builder, cohort (expanded), or pod (expanded)
      builderId = recipientId;
      const builderSnap = await adminDb
        .collection("builders")
        .doc(recipientId)
        .get();
      const builder = builderSnap.data();
      if (!builder) {
        result.skipped.push({ recipientId, reason: "builder_not_found" });
        continue;
      }
      if (input.channel === "email") {
        address = builder["email"] as string;
      } else if (input.channel === "sms") {
        // Get phone from notification prefs
        const prefs = await loadPreference(recipientId);
        if (!prefs?.sms?.phoneNumber || !prefs.sms.phoneVerified) {
          result.skipped.push({ recipientId, reason: "sms_not_verified" });
          continue;
        }
        address = prefs.sms.phoneNumber;
      }
    }

    if (!address) {
      result.skipped.push({ recipientId, reason: "no_address" });
      continue;
    }

    // Preference checks (skip for transactional)
    if (!isTransactional && builderId) {
      const prefs = await loadPreference(builderId);
      if (!prefs) {
        // Default prefs: allow digest and view notifications
        // Skip other types without explicit opt-in
        const categoryKey =
          input.channel === "email"
            ? templateConfig?.email
            : templateConfig?.sms;
        if (
          categoryKey &&
          categoryKey !== "weeklyDigest" &&
          categoryKey !== "viewNotifications"
        ) {
          result.skipped.push({ recipientId, reason: "no_prefs_non_default" });
          continue;
        }
      } else {
        // Check specific preference
        if (input.channel === "email" && templateConfig?.email) {
          const enabled = prefs.email?.[templateConfig.email];
          if (enabled === false) {
            result.skipped.push({
              recipientId,
              reason: `email_${templateConfig.email}_disabled`,
            });
            continue;
          }
        }
        if (input.channel === "sms" && templateConfig?.sms) {
          const enabled = prefs.sms?.[templateConfig.sms];
          if (enabled === false) {
            result.skipped.push({
              recipientId,
              reason: `sms_${templateConfig.sms}_disabled`,
            });
            continue;
          }
        }
        // Quiet hours - schedule for after quiet hours end instead of skipping
        if (input.respectQuietHours !== false) {
          const quietCheck = checkQuietHours(prefs);
          if (quietCheck.isQuiet && quietCheck.quietEndsAt) {
            // Schedule for delivery after quiet hours
            const scheduledId = await scheduleNotification({
              channel: input.channel,
              template: input.template,
              to: address,
              recipientBuilderId: builderId,
              triggerSource: input.triggerSource,
              data: input.data,
              scheduledFor: quietCheck.quietEndsAt,
              reason: "quiet_hours",
            });
            result.queued++;
            result.deliveryIds.push(`scheduled:${scheduledId}`);
            continue;
          }
        }
      }
    }

    // Bounce check for email
    if (input.channel === "email" && (await hasHardBounce(address))) {
      result.skipped.push({ recipientId, reason: "hard_bounce" });
      continue;
    }

    // Render template
    const rendered = renderTemplate(input.template, input.channel, input.data);

    // Create delivery record
    const deliveryId = await createDeliveryRecord({
      channel: input.channel,
      template: input.template,
      to: address,
      recipientBuilderId: builderId,
      triggerSource: input.triggerSource,
      status: "queued",
      provider: input.channel === "sms" ? "twilio" : "smtp",
    });
    result.deliveryIds.push(deliveryId);

    // Send immediately for transactional, queue otherwise
    // (In production, all non-critical sends would go through QStash)
    if (isTransactional || !input.scheduleAt) {
      try {
        let sendResult: {
          success: boolean;
          messageId?: string;
          error?: string;
        };

        if (input.channel === "email") {
          sendResult = await sendEmail(
            address,
            rendered.subject ?? "Buffalo Notification",
            rendered.html,
            rendered.text,
          );
        } else if (input.channel === "sms") {
          sendResult = await sendSms(
            address,
            rendered.smsBody ?? rendered.text,
          );
        } else {
          sendResult = { success: false, error: "push_not_implemented" };
        }

        if (sendResult.success) {
          await updateDeliveryStatus(deliveryId, {
            status: "sent",
            sentAt: new Date(),
            providerMessageId: sendResult.messageId,
          });
          result.queued++;
        } else {
          await updateDeliveryStatus(deliveryId, {
            status: "failed",
            failedAt: new Date(),
            lastError: sendResult.error,
          });
          result.skipped.push({
            recipientId,
            reason: sendResult.error ?? "send_failed",
          });
        }
      } catch (err) {
        logger.error("notification send failed", err);
        await updateDeliveryStatus(deliveryId, {
          status: "failed",
          failedAt: new Date(),
          lastError: err instanceof Error ? err.message : String(err),
        });
        result.skipped.push({
          recipientId,
          reason: err instanceof Error ? err.message : "send_exception",
        });
      }
    } else {
      // Scheduled send — would enqueue to QStash
      result.queued++;
    }
  }

  return result;
}

// ── Convenience wrappers ───────────────────────────────────────────

export async function sendTransactionalEmail(
  to: string,
  template: TemplateKey,
  data: Record<string, unknown>,
): Promise<SendResult> {
  return send({
    channel: "email",
    template,
    recipients: { type: "email", ids: [to] },
    data,
    triggerSource: { kind: "transactional" },
    respectQuietHours: false,
    bypassPreferences: true,
  });
}

export async function sendDigestEmail(
  builderId: string,
  template:
    | "digest.weeklyBuilder"
    | "digest.weeklyEmployer"
    | "digest.weeklyOrganizer",
  data: Record<string, unknown>,
): Promise<SendResult> {
  return send({
    channel: "email",
    template,
    recipients: { type: "builder", ids: [builderId] },
    data,
    triggerSource: { kind: "digest" },
    respectQuietHours: true,
    bypassPreferences: false,
  });
}

export async function sendCohortComm(
  cohortId: string,
  template: TemplateKey,
  data: Record<string, unknown>,
  organizerUid: string,
): Promise<SendResult> {
  return send({
    channel: "email",
    template,
    recipients: { type: "cohort", ids: [cohortId] },
    data,
    triggerSource: { kind: "cohortComm", organizerUid },
    respectQuietHours: true,
    bypassPreferences: false,
  });
}
