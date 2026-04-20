import { NextResponse } from "next/server";

import { verifyHmacSignature } from "@/lib/webhookSignature";
import { capture } from "@/services/observabilityService";
import { enqueue } from "@/services/queue";
import { recordDelivery } from "@/services/webhookDeliveryService";
import { logger } from "@/utils/logger";

/**
 * POST /api/webhook/square — Square webhook receiver.
 *
 * Square signs: HMAC-SHA256 of (notification_url + raw body) with your signature key.
 * Header: X-Square-HMACSHA256-Signature (base64).
 */
export async function POST(request: Request) {
  const secret = process.env["SQUARE_WEBHOOK_SIGNATURE_KEY"];
  const notificationUrl = process.env["SQUARE_NOTIFICATION_URL"] ?? request.url;
  if (!secret) {
    logger.error("SQUARE_WEBHOOK_SIGNATURE_KEY not set");
    return NextResponse.json(
      { error: "Not configured", code: "EVIDENCE_WEBHOOK_NOT_CONFIGURED" },
      { status: 500 },
    );
  }

  const rawBody = await request.text();
  const sig = request.headers.get("x-square-hmacsha256-signature");
  const sigValid = verifyHmacSignature({
    rawBody: notificationUrl + rawBody,
    header: sig,
    secret,
    encoding: "base64",
  });
  if (!sigValid) {
    return NextResponse.json(
      { error: "Bad signature", code: "EVIDENCE_WEBHOOK_BAD_SIG" },
      { status: 401 },
    );
  }

  let body: { event_id?: string; type?: string } & Record<string, unknown>;
  try {
    body = JSON.parse(rawBody) as { event_id?: string; type?: string } & Record<
      string,
      unknown
    >;
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON", code: "EVIDENCE_WEBHOOK_BAD_BODY" },
      { status: 400 },
    );
  }

  const providerEventId = body.event_id ?? `sq_${Date.now()}`;
  const event = body.type ?? "unknown";

  const delivery = await recordDelivery({
    provider: "square",
    providerEventId,
    signatureValid: true,
    body,
  });
  if (!delivery.created) {
    return NextResponse.json({ ok: true, duplicate: true });
  }

  await enqueue(
    "evidence.normalize",
    {
      provider: "square",
      deliveryId: delivery.deliveryId,
      providerEventId,
      event,
      body,
    },
    { id: `normalize_${delivery.deliveryId}` },
  );

  void capture({
    event: "evidence.webhook.received",
    properties: { provider: "square", eventType: event },
  });

  return NextResponse.json({ ok: true, event, queued: true });
}
