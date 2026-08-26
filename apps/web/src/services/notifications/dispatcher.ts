// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// NOTIFICATION DISPATCHER
// Public send entry point, channel routing, delivery tracking, bounce
// handling, and scheduled-notification processing.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { FieldValue } from "firebase-admin/firestore";

import { TEMPLATE_PREFERENCE_MAP, loadPreference } from "./preferences";
import { renderTemplate } from "./templates";
import type { RenderedTemplate } from "./templates";
import type {
  Channel,
  NotificationDelivery,
  ScheduledNotification,
  SendInput,
  SendResult,
  TemplateKey,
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

type DeliveryInput = Omit<NotificationDelivery, "id" | "queuedAt" | "attempts">;
type SendEmailResult = { success: boolean; messageId?: string; error?: string };
type BuilderRecord = { email?: string };
type ScheduledRecord = {
  id: string;
  notification: Omit<ScheduledNotification, "id">;
};
type NotificationData = SendInput["data"];
type ScheduledUpdates = { deliveryId?: string; error?: string };
type ErrorMetadata = { id?: string; error?: unknown };

function readOptionalString(
  value: Record<string, unknown> | null | undefined,
  key: string,
): string | undefined {
  if (!value) {
    return undefined;
  }
  const field = value[key];
  return typeof field === "string" ? field : undefined;
}
type BounceInput = {
  address: string;
  channel: Channel;
  bounceType: "hard" | "soft" | "complaint";
  providerMessageId?: string;
  providerReason?: string;
  deliveryId: string;
};

// ── Delivery record ────────────────────────────────────────────────

async function createDeliveryRecord(data: DeliveryInput): Promise<string> {
  const ref = await adminDb.collection("notificationDeliveries").add({
    ...data,
    attempts: 0,
    queuedAt: FieldValue.serverTimestamp(),
  });
  return ref.id;
}

export interface NotificationDispatcherDependencies {
  templatePreferenceMap: typeof TEMPLATE_PREFERENCE_MAP;
  loadPreference: typeof loadPreference;
  renderTemplate: (
    template: TemplateKey,
    channel: Channel,
    data: NotificationData,
  ) => RenderedTemplate;
  hasHardBounce: (address: string) => Promise<boolean>;
  createDeliveryRecord: (data: DeliveryInput) => Promise<string>;
  updateDeliveryStatus: (
    deliveryId: string,
    updates: Partial<NotificationDelivery>,
  ) => Promise<void>;
  sendEmail: (
    to: string,
    subject: string,
    html: string,
    text?: string,
  ) => Promise<SendEmailResult>;
  findBuilder: (builderId: string) => Promise<BuilderRecord | null>;
  findScheduled: () => Promise<ScheduledRecord[]>;
  markScheduled: (id: string, updates: ScheduledUpdates) => Promise<void>;
  recordBounce: (opts: BounceInput) => Promise<void>;
  loggerError: (message: string, metadata?: ErrorMetadata) => void;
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

async function findDefaultBuilder(
  builderId: string,
): Promise<BuilderRecord | null> {
  const snap = await adminDb.collection("builders").doc(builderId).get();
  return { email: readOptionalString(snap.data(), "email") };
}

async function findDefaultScheduled(): Promise<ScheduledRecord[]> {
  const snap = await adminDb
    .collection("scheduledNotifications")
    .where("scheduledFor", "<=", new Date())
    .where("processedAt", "==", null)
    .limit(100)
    .get();
  return snap.docs.map((doc) => ({
    id: doc.id,
    notification: doc.data() as Omit<ScheduledNotification, "id">,
  }));
}

async function markDefaultScheduled(
  id: string,
  updates: ScheduledUpdates,
): Promise<void> {
  await adminDb
    .collection("scheduledNotifications")
    .doc(id)
    .update({
      ...updates,
      processedAt: FieldValue.serverTimestamp(),
    });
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

const defaultNotificationDependencies: NotificationDispatcherDependencies = {
  templatePreferenceMap: TEMPLATE_PREFERENCE_MAP,
  loadPreference,
  renderTemplate,
  hasHardBounce,
  createDeliveryRecord,
  updateDeliveryStatus,
  sendEmail,
  findBuilder: findDefaultBuilder,
  findScheduled: findDefaultScheduled,
  markScheduled: markDefaultScheduled,
  recordBounce: async (opts) => {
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
    if (!autoDisabled || opts.channel !== "email") {
      return;
    }
    const builderSnap = await adminDb
      .collection("builders")
      .where("email", "==", opts.address.toLowerCase())
      .limit(1)
      .get();
    const firstDoc = builderSnap.docs[0];
    if (!builderSnap.empty && firstDoc) {
      await adminDb
        .collection("builders")
        .doc(firstDoc.id)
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
  },
  loggerError: (message, metadata) => logger.error(message, metadata),
};

export function createNotificationDispatcher(
  overrides: Partial<NotificationDispatcherDependencies> = {},
) {
  const dependencies: NotificationDispatcherDependencies = {
    ...defaultNotificationDependencies,
    ...overrides,
  };

  async function processScheduled(): Promise<{
    processed: number;
    sent: number;
    failed: number;
  }> {
    const stats = { processed: 0, sent: 0, failed: 0 };
    for (const { id, notification } of await dependencies.findScheduled()) {
      stats.processed++;
      try {
        const rendered = dependencies.renderTemplate(
          notification.template,
          notification.channel,
          notification.data,
        );
        const deliveryId = await dependencies.createDeliveryRecord({
          channel: notification.channel,
          template: notification.template,
          to: notification.to,
          recipientBuilderId: notification.recipientBuilderId,
          triggerSource: notification.triggerSource,
          status: "queued",
          provider: "smtp",
          scheduledFor: notification.scheduledFor,
        });
        const sendResult =
          notification.channel === "email"
            ? await dependencies.sendEmail(
                notification.to,
                rendered.subject ?? "Buffalo Notification",
                rendered.html,
                rendered.text,
              )
            : { success: false, error: "push_not_implemented" };
        if (sendResult.success) {
          await dependencies.updateDeliveryStatus(deliveryId, {
            status: "sent",
            sentAt: new Date(),
            providerMessageId: sendResult.messageId,
          });
          stats.sent++;
        } else {
          await dependencies.updateDeliveryStatus(deliveryId, {
            status: "failed",
            failedAt: new Date(),
            lastError: sendResult.error,
          });
          stats.failed++;
        }
        await dependencies.markScheduled(id, { deliveryId });
      } catch (err) {
        dependencies.loggerError("scheduled notification processing failed", {
          id,
          error: err,
        });
        stats.failed++;
        await dependencies.markScheduled(id, {
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }
    return stats;
  }

  async function recordBounceWithDependencies(
    opts: BounceInput,
  ): Promise<void> {
    await dependencies.recordBounce(opts);
  }

  async function dispatch(input: SendInput): Promise<SendResult> {
    const result: SendResult = { queued: 0, skipped: [], deliveryIds: [] };
    const templateConfig = dependencies.templatePreferenceMap[input.template];
    const isTransactional =
      templateConfig?.transactional || input.bypassPreferences;

    for (const recipientId of input.recipients.ids) {
      let address: string | undefined;
      let builderId: string | undefined;
      if (input.recipients.type === "email") {
        address = recipientId;
      } else {
        builderId = recipientId;
        const builder = await dependencies.findBuilder(recipientId);
        if (!builder) {
          result.skipped.push({ recipientId, reason: "builder_not_found" });
          continue;
        }
        if (input.channel === "email") {
          address = builder.email;
        }
      }
      if (!address) {
        result.skipped.push({ recipientId, reason: "no_address" });
        continue;
      }
      if (!isTransactional && builderId) {
        const prefs = await dependencies.loadPreference(builderId);
        if (!prefs) {
          const categoryKey = templateConfig?.email;
          if (
            categoryKey &&
            categoryKey !== "weeklyDigest" &&
            categoryKey !== "viewNotifications"
          ) {
            result.skipped.push({
              recipientId,
              reason: "no_prefs_non_default",
            });
            continue;
          }
        } else if (
          templateConfig?.email &&
          prefs.email?.[templateConfig.email] === false
        ) {
          result.skipped.push({
            recipientId,
            reason: `email_${templateConfig.email}_disabled`,
          });
          continue;
        }
      }
      if (
        input.channel === "email" &&
        (await dependencies.hasHardBounce(address))
      ) {
        result.skipped.push({ recipientId, reason: "hard_bounce" });
        continue;
      }
      const rendered = dependencies.renderTemplate(
        input.template,
        input.channel,
        input.data,
      );
      const deliveryId = await dependencies.createDeliveryRecord({
        channel: input.channel,
        template: input.template,
        to: address,
        recipientBuilderId: builderId,
        triggerSource: input.triggerSource,
        status: "queued",
        provider: "smtp",
      });
      result.deliveryIds.push(deliveryId);
      if (isTransactional || !input.scheduleAt) {
        let sendResult: SendEmailResult;
        try {
          if (input.channel === "email") {
            sendResult = await dependencies.sendEmail(
              address,
              rendered.subject ?? "Buffalo Notification",
              rendered.html,
              rendered.text,
            );
          } else {
            sendResult = { success: false, error: "push_not_implemented" };
          }
        } catch (err) {
          const error = err instanceof Error ? err.message : String(err);
          dependencies.loggerError("notification send failed", {
            id: deliveryId,
            error: err,
          });
          sendResult = { success: false, error };
        }
        if (sendResult.success) {
          await dependencies.updateDeliveryStatus(deliveryId, {
            status: "sent",
            sentAt: new Date(),
            providerMessageId: sendResult.messageId,
          });
          result.queued++;
        } else {
          await dependencies.updateDeliveryStatus(deliveryId, {
            status: "failed",
            failedAt: new Date(),
            lastError: sendResult.error,
          });
          result.skipped.push({
            recipientId,
            reason: sendResult.error ?? "send_failed",
          });
        }
      } else {
        result.queued++;
      }
    }
    return result;
  }

  return {
    dispatchNotification: dispatch,
    processScheduledNotifications: processScheduled,
    recordBounce: recordBounceWithDependencies,
    sendTransactionalEmail: (
      to: string,
      template: TemplateKey,
      data: NotificationData,
    ) =>
      dispatch({
        channel: "email",
        template,
        recipients: { type: "email", ids: [to] },
        data,
        triggerSource: { kind: "transactional" },
        bypassPreferences: true,
      }),
    sendDigestEmail: (
      builderId: string,
      template: "digest.weeklyBuilder",
      data: NotificationData,
    ) =>
      dispatch({
        channel: "email",
        template,
        recipients: { type: "builder", ids: [builderId] },
        data,
        triggerSource: { kind: "digest" },
        bypassPreferences: false,
      }),
  };
}

const defaultNotificationDispatcher = createNotificationDispatcher();

export const dispatchNotification =
  defaultNotificationDispatcher.dispatchNotification;
export const processScheduledNotifications =
  defaultNotificationDispatcher.processScheduledNotifications;
export const recordBounce = defaultNotificationDispatcher.recordBounce;
export const sendTransactionalEmail =
  defaultNotificationDispatcher.sendTransactionalEmail;
export const sendDigestEmail = defaultNotificationDispatcher.sendDigestEmail;
