import { z } from "zod";

import { builderIdForWebhookToken } from "@/builders/webhookTokens";
import { readJsonWithinLimit } from "@/lib/http/body";
import { noStoreJson } from "@/lib/http/noStoreJson";
import { enforce, ipIdentifier } from "@/lib/http/rateLimit";
import {
  createDraftFromInbound,
  normalizeInboundItem,
  type InboundWorkItem,
} from "@/projects/inboundWebhook";
import { logger } from "@/utils/logger";

const MAX_WEBHOOK_BODY_BYTES = 16_384;

/**
 * POST /api/webhook/inbound/[token]
 * The universal inbound aggregator. The `[token]` path segment authenticates the
 * builder (a per-builder webhook token, hashed at rest). Body is a normalized
 * work item: { title, url?, occurredAt?, sourceRef? }. The item arrives as a
 * draft (source `"webhook"` → write-trust forces private + agent-drafted) and is
 * created idempotently on `sourceRef` (or a payload hash). This is also the path
 * an MCP/CLI integration can post to.
 */
export async function handleInbound(request: Request, token: string) {
  const limited = await enforce("api.webhook-inbound", ipIdentifier(request));
  if (limited) {
    return limited;
  }

  let builderId: string | null;
  try {
    builderId = await builderIdForWebhookToken(token);
  } catch (err) {
    logger.error("inbound webhook token lookup failed", err);
    return noStoreJson({ error: "Could not process webhook" }, 500);
  }
  if (!builderId) {
    return noStoreJson({ error: "Unauthorized" }, 401);
  }

  const readResult = await readJsonWithinLimit(request, MAX_WEBHOOK_BODY_BYTES);
  if (readResult.kind === "too-large") {
    return noStoreJson(
      { error: "Webhook body is too large", code: "PAYLOAD_TOO_LARGE" },
      413,
    );
  }
  if (readResult.kind === "invalid") {
    return noStoreJson({ error: "Invalid JSON body" }, 400);
  }

  const parsed = z.record(z.string(), z.unknown()).safeParse(readResult.value);
  if (!parsed.success) {
    return noStoreJson({ error: "Invalid JSON body" }, 400);
  }
  // SAFETY: the object boundary is parsed before normalizeInboundItem reads its fields.
  const body = parsed.data as InboundWorkItem;

  const item = normalizeInboundItem(body);
  if (!item) {
    return noStoreJson({ error: "A `title` is required." }, 400);
  }

  try {
    const result = await createDraftFromInbound(builderId, item);
    return noStoreJson(
      { ok: true, id: result.id, created: result.created },
      result.created ? 201 : 200,
    );
  } catch (err) {
    logger.error("inbound webhook write failed", err);
    return noStoreJson({ error: "Could not record item" }, 500);
  }
}
