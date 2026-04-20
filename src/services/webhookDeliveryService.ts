// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// WEBHOOK DELIVERY SERVICE
// Idempotent audit trail for every inbound webhook. One record per
// (provider, providerEventId). Storage: webhookDeliveries/{deliveryId}
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { FieldValue } from "firebase-admin/firestore";

import { adminDb } from "@/services/firebaseAdmin";
import type {
  WebhookProcessedStatus,
  WebhookProvider,
} from "@/types/accelerator";

const INLINE_BODY_LIMIT_BYTES = 900_000; // leave headroom under Firestore 1MB doc limit

export function deliveryId(
  provider: WebhookProvider,
  providerEventId: string,
): string {
  return `${provider}_${providerEventId}`;
}

function deliveriesRef() {
  return adminDb.collection("webhookDeliveries");
}

export interface RecordDeliveryInput {
  provider: WebhookProvider;
  providerEventId: string;
  signatureValid: boolean;
  body: unknown;
}

export interface RecordDeliveryResult {
  deliveryId: string;
  /** false if this (provider, providerEventId) was already recorded — duplicate delivery. */
  created: boolean;
}

/**
 * Record a webhook delivery using Firestore `create()` so duplicates are detected
 * atomically. Returns `{created: false}` on duplicate — caller should 200 noop.
 *
 * Large payloads (> 900KB) are NOT persisted inline in this helper; callers should
 * have already uploaded to Storage and passed a reference if they hit that limit.
 */
export async function recordDelivery(
  input: RecordDeliveryInput,
): Promise<RecordDeliveryResult> {
  const id = deliveryId(input.provider, input.providerEventId);
  const bodySize = byteSize(input.body);
  const ref = deliveriesRef().doc(id);
  const doc: Record<string, unknown> = {
    provider: input.provider,
    providerEventId: input.providerEventId,
    receivedAt: FieldValue.serverTimestamp(),
    signatureValid: input.signatureValid,
  };
  if (bodySize <= INLINE_BODY_LIMIT_BYTES) {
    doc["bodyInline"] = input.body;
  } else {
    // Caller is expected to have persisted elsewhere; flag it.
    doc["bodyInline"] = { _truncated: true, byteSize: bodySize };
  }

  try {
    await ref.create(doc);
    return { deliveryId: id, created: true };
  } catch (err) {
    const code = (err as { code?: number | string }).code;
    if (code === 6 || code === "already-exists") {
      return { deliveryId: id, created: false };
    }
    throw err;
  }
}

export interface MarkProcessedInput {
  deliveryId: string;
  status: WebhookProcessedStatus;
  processError?: string;
  createdWorkEntryIds?: string[];
  createdMilestoneIds?: string[];
}

export async function markProcessed(input: MarkProcessedInput): Promise<void> {
  const updates: Record<string, unknown> = {
    processedAt: FieldValue.serverTimestamp(),
    processedStatus: input.status,
  };
  if (input.processError) {
    updates["processError"] = input.processError;
  }
  if (input.createdWorkEntryIds?.length) {
    updates["createdWorkEntryIds"] = input.createdWorkEntryIds;
  }
  if (input.createdMilestoneIds?.length) {
    updates["createdMilestoneIds"] = input.createdMilestoneIds;
  }
  await deliveriesRef().doc(input.deliveryId).update(updates);
}

function byteSize(value: unknown): number {
  try {
    return Buffer.byteLength(JSON.stringify(value ?? {}), "utf8");
  } catch {
    return 0;
  }
}
