// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// NORMALIZATION SERVICE
// Dispatches `evidence.normalize` queue jobs to provider-specific normalizers.
// Called by the queue processor (app/api/cron/process-queue/route.ts).
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import {
  normalizeGitHub,
  type GitHubNormalizePayload,
  type GitHubWebhookBody,
} from "@/services/normalizers/github";
import { normalizeSquare } from "@/services/normalizers/square";
import { capture } from "@/services/observabilityService";
import type { QueueJob } from "@/services/queue";
import { markProcessed } from "@/services/webhookDeliveryService";

export type NormalizeProvider =
  | "github"
  | "square"
  | "instagram"
  | "substack"
  | "twilio"
  | "resend-inbound";

export interface NormalizePayload {
  provider: NormalizeProvider;
  deliveryId: string;
  providerEventId: string;
  /** Provider-specific event type/verb. */
  event: string;
  body: unknown;
}

/** Entry point called by the queue processor. */
export async function handleNormalizeJob(
  job: QueueJob<NormalizePayload>,
): Promise<void> {
  const p = job.payload;
  if (!p?.provider || !p.deliveryId) {
    throw new Error(
      "EVIDENCE_NORMALIZE_MALFORMED: missing provider or deliveryId",
    );
  }

  try {
    const result = await dispatch(p);
    await markProcessed({
      deliveryId: p.deliveryId,
      status: result.status === "ok" ? "ok" : "skipped",
      ...(result.workEntryIds.length
        ? { createdWorkEntryIds: result.workEntryIds }
        : {}),
      ...(result.milestoneIds.length
        ? { createdMilestoneIds: result.milestoneIds }
        : {}),
    });
    if (result.status === "skipped") {
      void capture({
        event: "evidence.webhook.skipped",
        properties: { provider: p.provider, reason: result.skipReason },
      });
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await markProcessed({
      deliveryId: p.deliveryId,
      status: "failed",
      processError: msg,
    });
    void capture({
      event: "evidence.sync.failed",
      properties: { provider: p.provider, error: msg },
    });
    throw err; // let queue mark for retry / DLQ
  }
}

async function dispatch(p: NormalizePayload): Promise<{
  status: "ok" | "skipped";
  skipReason?: string;
  workEntryIds: string[];
  milestoneIds: string[];
}> {
  switch (p.provider) {
    case "github":
      return normalizeGitHub({
        event: p.event,
        deliveryId: p.deliveryId,
        body: p.body as GitHubWebhookBody,
      } satisfies GitHubNormalizePayload);
    case "square":
      return normalizeSquare({
        event: p.event,
        deliveryId: p.deliveryId,
        body: p.body as Parameters<typeof normalizeSquare>[0]["body"],
      });
    default:
      // instagram | substack | twilio | resend-inbound enqueue deliveries but
      // need dedicated normalizers before work entries/milestones are produced.
      return {
        status: "skipped",
        skipReason: `no-normalizer:${p.provider}`,
        workEntryIds: [],
        milestoneIds: [],
      };
  }
}
