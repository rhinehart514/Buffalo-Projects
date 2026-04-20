// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// OUTBOUND NOTIFICATION SERVICE
// Per docs/specs/backend/12-notifications.md
// Preference checks, quiet hours, channel routing, delivery tracking.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { FieldValue } from "firebase-admin/firestore";

import { transporter, SMTP_FROM } from "@/services/emailTransport";
import { adminDb } from "@/services/firebaseAdmin";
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
  sentAt?: Date;
  deliveredAt?: Date;
  failedAt?: Date;
  lastError?: string;
  skippedReason?: string;
  chapterId?: string;
  cohortId?: string;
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

function isInQuietHours(prefs: NotificationPreference): boolean {
  if (!prefs.quietHours?.start || !prefs.quietHours?.end) {
    return false;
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

    if (startMins <= endMins) {
      return nowMins >= startMins && nowMins < endMins;
    }
    // Overnight range: 22:00-07:00
    return nowMins >= startMins || nowMins < endMins;
  } catch {
    return false;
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

// ── Template rendering (stub — to be expanded) ─────────────────────

interface RenderedTemplate {
  subject?: string;
  html: string;
  text: string;
  smsBody?: string;
}

function renderTemplate(
  template: TemplateKey,
  _channel: Channel,
  data: Record<string, unknown>,
): RenderedTemplate {
  // Simplified rendering — real implementation would load from src/notifications/templates/
  const subject = `Buffalo: ${template.replace(/\./g, " ")}`;
  const html = `<p>${JSON.stringify(data)}</p>`;
  const text = JSON.stringify(data);
  const smsBody = text.slice(0, 160);
  return { subject, html, text, smsBody };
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
        // Quiet hours
        if (input.respectQuietHours !== false && isInQuietHours(prefs)) {
          // TODO: Schedule for after quiet hours instead of skipping
          result.skipped.push({ recipientId, reason: "quiet_hours" });
          continue;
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
