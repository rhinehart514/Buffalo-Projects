import { z } from "zod";

import { readTextBody } from "@/lib/http/body";
import { noStoreJson } from "@/lib/http/noStoreJson";
import { getBuilderProjects } from "@/projects/repository";
import {
  findBuilderByLinearWebhookId,
  normalizeLinearWebhook,
  openLinearWebhookSecret,
  verifyLinearSignature,
  type LinearWebhookPayload,
} from "@/services/linearService";
import { createManualWorkEntry } from "@/services/workEntryService";
import { logger } from "@/utils/logger";

const linearWebhookBodySchema = z
  .object({
    webhookId: z.string().optional(),
    webhookTimestamp: z.number().finite(),
  })
  .passthrough();

const MAX_WEBHOOK_AGE_MS = 60_000;

/**
 * POST /api/linear/webhook
 *
 * Receives Linear webhook deliveries (auto-registered at connect). Thin
 * handler: resolve the owning builder by `webhookId`, verify the signature
 * with that builder's stored secret, normalize, and create a `source:
 * "linear"` entry idempotently. Linear is clean/high-signal → write-trust
 * auto-keeps it (no draft). We match to a Buffalo project where the Linear
 * project name lines up.
 *
 * HONESTY: an entry is created only from a real, signature-verified
 * completion event. Returns 2xx fast so Linear doesn't retry needlessly.
 */
export async function POST(request: Request) {
  // Read the raw body first — signature verification is over the exact bytes.
  const rawBody = await readTextBody(request);
  const signature = request.headers.get("linear-signature");

  let payload: LinearWebhookPayload;
  try {
    payload = JSON.parse(rawBody) as LinearWebhookPayload;
  } catch {
    return noStoreJson({ error: "Invalid JSON" }, 400);
  }

  const parsed = linearWebhookBodySchema.safeParse(payload);
  if (!parsed.success) {
    return noStoreJson({ error: "Invalid webhook payload" }, 400);
  }
  // SAFETY: the schema establishes an object with an optional webhookId and
  // preserves the provider fields consumed by normalizeLinearWebhook.
  payload = parsed.data as LinearWebhookPayload;

  const webhookId = payload.webhookId;
  if (!webhookId) {
    return noStoreJson({ error: "Missing webhookId" }, 400);
  }

  let owner: Awaited<ReturnType<typeof findBuilderByLinearWebhookId>>;
  try {
    owner = await findBuilderByLinearWebhookId(webhookId);
  } catch (err) {
    logger.error("Linear webhook: owner lookup failed", err);
    return noStoreJson({ error: "Processing failed" }, 500);
  }
  if (!owner) {
    // Unknown webhook — likely a stale registration after a disconnect.
    return noStoreJson({ ok: true, ignored: "unknown_webhook" });
  }

  const secret = openLinearWebhookSecret(owner.creds);
  if (!secret) {
    logger.warn("Linear webhook: builder secret unreadable", {
      builderId: owner.builderId,
    });
    return noStoreJson({ error: "Secret unavailable" }, 500);
  }

  if (!verifyLinearSignature(rawBody, signature, secret)) {
    logger.warn("Linear webhook: bad signature", {
      builderId: owner.builderId,
    });
    return noStoreJson({ error: "Bad signature" }, 401);
  }

  // The verified raw body contains Linear's millisecond send timestamp.
  if (
    Math.abs(Date.now() - parsed.data.webhookTimestamp) > MAX_WEBHOOK_AGE_MS
  ) {
    return noStoreJson({ error: "Expired webhook" }, 401);
  }

  const normalized = normalizeLinearWebhook(payload);
  if (!normalized) {
    // A non-completion update (e.g. a backlog edit) — verified, just not
    // record-worthy. Acknowledge so Linear doesn't retry.
    return noStoreJson({ ok: true, kept: false });
  }

  try {
    // Match to a Buffalo project by Linear project name, when present.
    let projectId: string | undefined;
    if (normalized.linearProjectName) {
      const projects = await getBuilderProjects(owner.builderId);
      const wanted = normalized.linearProjectName.trim().toLowerCase();
      projectId = projects.find(
        (p) => p.title.trim().toLowerCase() === wanted,
      )?.id;
    }

    // source: "linear" → write-trust auto-keeps (clean/high-signal).
    // Idempotent on the issue id via sourceRef.
    await createManualWorkEntry(owner.builderId, {
      title: normalized.title,
      source: "linear",
      sourceRef: normalized.sourceRef,
      ...(projectId ? { projectId } : {}),
      ...(normalized.annotation ? { annotation: normalized.annotation } : {}),
      ...(normalized.url ? { evidenceLinks: [normalized.url] } : {}),
      visibility: "private",
      occurredAt: normalized.occurredAt,
    });

    return noStoreJson({ ok: true, kept: true });
  } catch (err) {
    logger.error("Linear webhook: failed to create entry", err);
    return noStoreJson({ error: "Processing failed" }, 500);
  }
}
