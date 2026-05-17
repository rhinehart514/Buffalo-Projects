import { NextResponse } from "next/server";

import { verifyHmacSignature } from "@/lib/webhookSignature";
import {
  getDeliveryByProviderId,
  recordBounce,
  updateDeliveryStatus,
} from "@/services/outboundNotificationService";
import { logger } from "@/utils/logger";

interface ResendEvent {
  type: string;
  data: {
    email_id?: string;
    to?: string[];
    from?: string;
    bounce?: {
      bounce_type?: "hard" | "soft";
      message?: string;
    };
  };
  created_at?: string;
}

/**
 * POST /api/webhook/resend/events
 * Resend delivery webhooks: delivered, bounced, complained, opened, clicked.
 */
export async function POST(request: Request) {
  const secret = process.env["RESEND_WEBHOOK_SECRET"];
  if (!secret) {
    logger.warn("RESEND_WEBHOOK_SECRET not configured");
    return NextResponse.json(
      { error: "Not configured", code: "WEBHOOK_NOT_CONFIGURED" },
      { status: 500 },
    );
  }

  const rawBody = await request.text();
  const signature =
    request.headers.get("resend-signature") ??
    request.headers.get("svix-signature");

  // Resend uses Svix for webhooks; signature format varies
  // For simplicity, we accept if the webhook secret matches a basic HMAC
  const sigValid = verifyHmacSignature({
    rawBody,
    header: signature,
    secret,
    encoding: "hex",
  });

  if (!sigValid) {
    // Try base64 encoding as fallback
    const sigValidB64 = verifyHmacSignature({
      rawBody,
      header: signature,
      secret,
      encoding: "base64",
    });
    if (!sigValidB64) {
      return NextResponse.json(
        { error: "Invalid signature", code: "WEBHOOK_BAD_SIG" },
        { status: 401 },
      );
    }
  }

  let event: ResendEvent;
  try {
    event = JSON.parse(rawBody) as ResendEvent;
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON", code: "WEBHOOK_BAD_BODY" },
      { status: 400 },
    );
  }

  const emailId = event.data?.email_id;
  if (!emailId) {
    // Ignore events without email ID
    return NextResponse.json({ ok: true, ignored: "no_email_id" });
  }

  // Look up delivery record
  const delivery = await getDeliveryByProviderId(emailId);
  if (!delivery) {
    // We may not have a record if this wasn't sent through our system
    return NextResponse.json({ ok: true, ignored: "no_delivery_record" });
  }

  const eventType = event.type;

  switch (eventType) {
    case "email.delivered":
      await updateDeliveryStatus(delivery.id, {
        status: "delivered",
        deliveredAt: new Date(),
      });
      break;

    case "email.bounced": {
      const bounceType =
        event.data.bounce?.bounce_type === "hard" ? "hard" : "soft";
      const toAddress = event.data.to?.[0] || delivery.data.to;

      await updateDeliveryStatus(delivery.id, {
        status: "bounced",
        failedAt: new Date(),
        lastError: event.data.bounce?.message || "Email bounced",
      });

      await recordBounce({
        address: toAddress,
        channel: "email",
        bounceType,
        providerMessageId: emailId,
        providerReason: event.data.bounce?.message,
        deliveryId: delivery.id,
      });
      break;
    }

    case "email.complained": {
      const toAddress = event.data.to?.[0] || delivery.data.to;

      await updateDeliveryStatus(delivery.id, {
        status: "complained",
        failedAt: new Date(),
        lastError: "Marked as spam",
      });

      await recordBounce({
        address: toAddress,
        channel: "email",
        bounceType: "complaint",
        providerMessageId: emailId,
        providerReason: "User marked as spam",
        deliveryId: delivery.id,
      });
      break;
    }

    case "email.opened":
    case "email.clicked":
      // Track engagement (could be used for analytics)
      // For now, just acknowledge
      break;

    default:
      logger.info("resend webhook ignored event type", { type: eventType });
  }

  return NextResponse.json({ ok: true, type: eventType });
}
