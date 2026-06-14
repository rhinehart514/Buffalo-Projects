import { NextResponse } from "next/server";

import {
  builderIdForWebhookToken,
  createDraftFromInbound,
  normalizeInboundItem,
  type InboundWorkItem,
} from "@/services/webhookService";
import { logger } from "@/utils/logger";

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

  const builderId = await builderIdForWebhookToken(token);
  if (!builderId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: InboundWorkItem;
  try {
    body = (await request.json()) as InboundWorkItem;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const item = normalizeInboundItem(body);
  if (!item) {
    return NextResponse.json(
      { error: "A `title` is required." },
      { status: 400 },
    );
  }

  try {
    const result = await createDraftFromInbound(builderId, item);
    return NextResponse.json(
      { ok: true, id: result.id, created: result.created },
      { status: result.created ? 201 : 200 },
    );
  } catch (err) {
    logger.error("inbound webhook write failed", err);
    return NextResponse.json(
      { error: "Could not record item" },
      { status: 500 },
    );
  }
}
