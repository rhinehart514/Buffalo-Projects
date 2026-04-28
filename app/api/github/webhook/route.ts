import { NextResponse } from "next/server";

import { verifyGitHubSignature } from "@/lib/webhookSignature";
import { capture } from "@/services/observabilityService";
import { enqueue } from "@/services/queue";
import { systemLogger } from "@/services/systemLogger";
import { recordDelivery } from "@/services/webhookDeliveryService";
import { logger } from "@/utils/logger";

/**
 * POST /api/github/webhook
 *
 * Thin handler: verify signature, record delivery idempotently, enqueue
 * normalization. Returns 2xx fast so GitHub doesn't retry.
 *
 * Per docs/specs/backend/03-evidence-ingestion.md §3.1.
 */
export async function POST(request: Request) {
  const secret = process.env["GITHUB_WEBHOOK_SECRET"];
  if (!secret) {
    logger.error("GITHUB_WEBHOOK_SECRET not set; refusing to process webhook");
    return NextResponse.json(
      {
        error: "Server misconfigured",
        code: "EVIDENCE_WEBHOOK_NOT_CONFIGURED",
      },
      { status: 500 },
    );
  }

  const event = request.headers.get("x-github-event");
  const deliveryHeader = request.headers.get("x-github-delivery");
  const signature = request.headers.get("x-hub-signature-256");

  if (!event || !deliveryHeader) {
    return NextResponse.json(
      { error: "Missing GitHub headers", code: "EVIDENCE_WEBHOOK_BAD_HEADERS" },
      { status: 400 },
    );
  }

  // Read raw body for signature verification; parse after.
  const rawBody = await request.text();
  const sigValid = verifyGitHubSignature(rawBody, signature, secret);
  if (!sigValid) {
    logger.warn("github webhook bad signature", { delivery: deliveryHeader });
    systemLogger.webhook("warn", "GitHub webhook bad signature", {
      delivery: deliveryHeader,
      event,
    });
    return NextResponse.json(
      { error: "Bad signature", code: "EVIDENCE_WEBHOOK_BAD_SIG" },
      { status: 401 },
    );
  }

  let body: unknown;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON", code: "EVIDENCE_WEBHOOK_BAD_BODY" },
      { status: 400 },
    );
  }

  // Idempotent delivery record. Duplicate → 200 noop.
  const delivery = await recordDelivery({
    provider: "github",
    providerEventId: deliveryHeader,
    signatureValid: true,
    body,
  });
  if (!delivery.created) {
    return NextResponse.json({ ok: true, duplicate: true });
  }

  // Ping events: record the delivery, don't enqueue.
  if (event === "ping") {
    return NextResponse.json({ ok: true, event: "ping" });
  }

  // Enqueue normalization. Deterministic job id = delivery id so retries
  // of the webhook (already deduped above) or the enqueue itself are safe.
  await enqueue(
    "evidence.normalize",
    {
      provider: "github",
      deliveryId: delivery.deliveryId,
      providerEventId: deliveryHeader,
      event,
      body,
    },
    { id: `normalize_${delivery.deliveryId}` },
  );

  void capture({
    event: "evidence.webhook.received",
    properties: { provider: "github", eventType: event },
  });

  return NextResponse.json({ ok: true, event, queued: true });
}
