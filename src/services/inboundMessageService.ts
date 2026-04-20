// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// INBOUND MESSAGE SERVICE
// Audit record for SMS + email captures. One row per provider event.
// Storage: inboundMessages/{id}
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { FieldValue } from "firebase-admin/firestore";

import { adminDb } from "@/services/firebaseAdmin";
import type {
  InboundAttachment,
  InboundChannel,
  InboundProcessedStatus,
} from "@/types/accelerator";

export function inboundMessageId(
  channel: InboundChannel,
  providerEventId: string,
): string {
  return `${channel}_${providerEventId}`;
}

export interface RecordInboundInput {
  id: string;
  channel: InboundChannel;
  from: string;
  subject?: string;
  body: string;
  providerEventId: string;
  matchedBuilderId?: string;
  attachments?: InboundAttachment[];
}

export async function recordInbound(
  input: RecordInboundInput,
): Promise<{ created: boolean }> {
  const ref = adminDb.collection("inboundMessages").doc(input.id);
  const data: Record<string, unknown> = {
    channel: input.channel,
    from: input.from,
    body: input.body.slice(0, 20_000),
    providerEventId: input.providerEventId,
    receivedAt: FieldValue.serverTimestamp(),
  };
  if (input.subject) {
    data["subject"] = input.subject.slice(0, 400);
  }
  if (input.matchedBuilderId) {
    data["matchedBuilderId"] = input.matchedBuilderId;
  }
  if (input.attachments?.length) {
    data["attachments"] = input.attachments;
  }

  try {
    await ref.create(data);
    return { created: true };
  } catch (err) {
    const code = (err as { code?: number | string }).code;
    if (code === 6 || code === "already-exists") {
      return { created: false };
    }
    throw err;
  }
}

export async function markInboundProcessed(
  id: string,
  status: InboundProcessedStatus,
  opts?: { createdMilestoneId?: string; processError?: string },
): Promise<void> {
  const updates: Record<string, unknown> = {
    processedAt: FieldValue.serverTimestamp(),
    processedStatus: status,
  };
  if (opts?.createdMilestoneId) {
    updates["createdMilestoneId"] = opts.createdMilestoneId;
  }
  if (opts?.processError) {
    updates["processError"] = opts.processError;
  }
  await adminDb.collection("inboundMessages").doc(id).update(updates);
}

/** Find a builder by verified phone number (E.164) via notificationPrefs. */
export async function resolveBuilderByPhone(
  e164: string,
): Promise<string | null> {
  const snap = await adminDb
    .collectionGroup("notificationPrefs")
    .where("sms.phoneNumber", "==", e164)
    .where("sms.phoneVerified", "==", true)
    .limit(1)
    .get();
  if (snap.empty) {
    return null;
  }
  return (snap.docs[0]!.data()["builderId"] as string) ?? null;
}

export async function resolveBuilderByEmail(
  email: string,
): Promise<string | null> {
  const snap = await adminDb
    .collection("builders")
    .where("email", "==", email.toLowerCase())
    .limit(1)
    .get();
  if (snap.empty) {
    return null;
  }
  return snap.docs[0]!.id;
}
