import { NextResponse } from "next/server";
import { z } from "zod";

import { enforce, ipIdentifier } from "@/lib/rateLimit";
import {
  builderIdForWebhookToken,
  createDraftFromInbound,
  normalizeInboundItem,
  type InboundWorkItem,
} from "@/services/webhookService";
import { logger } from "@/utils/logger";

const MAX_WEBHOOK_BODY_BYTES = 16_384;

type JsonBodyReadResult =
  | { kind: "ok"; value: unknown }
  | { kind: "invalid" }
  | { kind: "too-large" };

async function readJsonBodyWithinLimit(
  request: Request,
): Promise<JsonBodyReadResult> {
  const declaredBytes = Number(request.headers.get("content-length"));
  if (
    Number.isFinite(declaredBytes) &&
    declaredBytes > MAX_WEBHOOK_BODY_BYTES
  ) {
    return { kind: "too-large" };
  }

  const reader = request.body?.getReader();
  if (!reader) {
    return { kind: "invalid" };
  }

  const decoder = new TextDecoder();
  let body = "";
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      totalBytes += value.byteLength;
      if (totalBytes > MAX_WEBHOOK_BODY_BYTES) {
        void reader.cancel().catch(() => undefined);
        return { kind: "too-large" };
      }
      body += decoder.decode(value, { stream: true });
    }
    body += decoder.decode();
    return { kind: "ok", value: JSON.parse(body) };
  } catch {
    return { kind: "invalid" };
  } finally {
    reader.releaseLock();
  }
}

function noStoreJson<T>(body: T, status?: number): NextResponse {
  const headers = { "Cache-Control": "no-store" };
  if (status === undefined) {
    return NextResponse.json(body, { headers });
  }
  return NextResponse.json(body, { status, headers });
}

interface Params {
  params: Promise<{ token: string }>;
}

/**
 * POST /api/webhook/inbound/[token]
 * The universal inbound aggregator. The `[token]` path segment authenticates the
 * builder (a per-builder webhook token, hashed at rest). Body is a normalized
 * work item: { title, url?, occurredAt?, sourceRef? }. The item arrives as a
 * draft (source `"webhook"` → write-trust forces private + agent-drafted) and is
 * created idempotently on `sourceRef` (or a payload hash). This is also the path
 * an MCP/CLI integration can post to.
 */
export async function POST(request: Request, { params }: Params) {
  const limited = await enforce("api.webhook-inbound", ipIdentifier(request));
  if (limited) {
    return limited;
  }

  const { token } = await params;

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

  const readResult = await readJsonBodyWithinLimit(request);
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
