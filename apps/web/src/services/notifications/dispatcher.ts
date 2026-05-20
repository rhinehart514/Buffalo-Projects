// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// NOTIFICATION DISPATCHER
// Public send entry point, channel routing, delivery tracking, bounce
// handling, and scheduled-notification processing.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { FieldValue } from "firebase-admin/firestore";

import {
  TEMPLATE_PREFERENCE_MAP,
  checkQuietHours,
  loadPreference,
} from "./preferences";
import { renderTemplate } from "./templates";
import type { TemplateKey } from "./templates";
import type {
  Channel,
  NotificationDelivery,
  ScheduledNotification,
  SendInput,
  SendResult,
} from "./types";

import { transporter, SMTP_FROM } from "@/services/emailTransport";
import { adminDb } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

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
// Twilio is gone from the product. The SMS branch is kept for type-level
// completeness; the live env has no credentials, so it short-circuits.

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

// ── Main send function ─────────────────────────────────────────────

export async function dispatchNotification(
  input: SendInput,
): Promise<SendResult> {
  const result: SendResult = { queued: 0, skipped: [], deliveryIds: [] };
  const templateConfig = TEMPLATE_PREFERENCE_MAP[input.template];
  const isTransactional =
    templateConfig?.transactional || input.bypassPreferences;

  const recipientIds = input.recipients.ids;

  for (const recipientId of recipientIds) {
    let address: string | undefined;
    let builderId: string | undefined;

    if (input.recipients.type === "email") {
      address = recipientId;
    } else if (input.recipients.type === "phone") {
      address = recipientId;
    } else {
      // builder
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
        // Default prefs: allow digest, view notifications, and follow
        // pings (mentors who never set prefs still want these). Skip
        // other types without explicit opt-in.
        const categoryKey =
          input.channel === "email"
            ? templateConfig?.email
            : templateConfig?.sms;
        if (
          categoryKey &&
          categoryKey !== "weeklyDigest" &&
          categoryKey !== "viewNotifications" &&
          categoryKey !== "follows"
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
              reason: `sms_${String(templateConfig.sms)}_disabled`,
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
  return dispatchNotification({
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
  template: "digest.weeklyBuilder",
  data: Record<string, unknown>,
): Promise<SendResult> {
  return dispatchNotification({
    channel: "email",
    template,
    recipients: { type: "builder", ids: [builderId] },
    data,
    triggerSource: { kind: "digest" },
    respectQuietHours: true,
    bypassPreferences: false,
  });
}
