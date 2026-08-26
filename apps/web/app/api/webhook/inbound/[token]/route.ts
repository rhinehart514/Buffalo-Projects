import { NextResponse } from "next/server";
import { z } from "zod";

import {
  builderIdForWebhookToken,
  createDraftFromInbound,
  normalizeInboundItem,
  type InboundWorkItem,
} from "@/services/webhookService";
import { logger } from "@/utils/logger";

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

  let submitted: unknown;
  try {
    submitted = await request.json();
  } catch {
    return noStoreJson({ error: "Invalid JSON body" }, 400);
  }

  const parsed = z.record(z.string(), z.unknown()).safeParse(submitted);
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
