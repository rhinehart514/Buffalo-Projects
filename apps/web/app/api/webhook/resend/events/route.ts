import { createHmac, timingSafeEqual } from "node:crypto";

import { NextResponse } from "next/server";
import { z } from "zod";

import {
  getDeliveryByProviderId,
  recordBounce,
  updateDeliveryStatus,
} from "@/services/outboundNotificationService";
import { logger } from "@/utils/logger";

function noStoreJson<T>(body: T, status?: number): NextResponse {
  const headers = { "Cache-Control": "no-store" };
  if (status === undefined) {
    return NextResponse.json(body, { headers });
  }
  return NextResponse.json(body, { status, headers });
}

const resendEventSchema = z
  .object({
    type: z.string(),
    data: z
      .object({
        email_id: z.string().optional(),
        to: z.array(z.string()).optional(),
        from: z.string().optional(),
        bounce: z
          .object({
            bounce_type: z.enum(["hard", "soft"]).optional(),
            message: z.string().optional(),
          })
          .optional(),
      })
      .passthrough(),
  })
  .passthrough();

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

const RESEND_TIMESTAMP_TOLERANCE_SECONDS = 5 * 60;

/**
 * Resend signs webhooks with Standard Webhooks/Svix semantics. The signed
 * content is `svix-id.svix-timestamp.rawBody`, and the secret is the base64
 * payload after the `whsec_` prefix. A request may contain several versioned
 * signatures; accept only a valid v1 signature inside the replay window.
 */
function verifyResendWebhookSignature(input: {
  rawBody: string;
  secret: string;
  id: string | null;
  timestamp: string | null;
  signature: string | null;
  nowSeconds?: number;
}): boolean {
  if (!input.id || !input.timestamp || !input.signature) {
    return false;
  }

  const timestampSeconds = Number(input.timestamp);
  if (!Number.isInteger(timestampSeconds)) {
    return false;
  }

  const nowSeconds = input.nowSeconds ?? Math.floor(Date.now() / 1000);
  if (
    Math.abs(nowSeconds - timestampSeconds) >
    RESEND_TIMESTAMP_TOLERANCE_SECONDS
  ) {
    return false;
  }

  const secretValue = input.secret.replace(/^whsec_/, "");
  let secretBytes: Buffer;
  try {
    secretBytes = Buffer.from(secretValue, "base64");
  } catch {
    return false;
  }
  if (secretBytes.length === 0) {
    return false;
  }

  const signedContent = `${input.id}.${input.timestamp}.${input.rawBody}`;
  const expected = createHmac("sha256", secretBytes)
    .update(signedContent)
    .digest("base64");

  return input.signature.split(/\s+/).some((candidate) => {
    const [version, provided] = candidate.split(",", 2);
    if (version !== "v1" || !provided) {
      return false;
    }
    const expectedBytes = Buffer.from(expected);
    const providedBytes = Buffer.from(provided);
    return (
      expectedBytes.length === providedBytes.length &&
      timingSafeEqual(expectedBytes, providedBytes)
    );
  });
}

/**
 * POST /api/webhook/resend/events
 * Resend delivery webhooks: delivered, bounced, complained, opened, clicked.
 */
export async function POST(request: Request) {
  const secret = process.env["RESEND_WEBHOOK_SECRET"];
  if (!secret) {
    logger.warn("RESEND_WEBHOOK_SECRET not configured");
    return noStoreJson(
      { error: "Not configured", code: "WEBHOOK_NOT_CONFIGURED" },
      500,
    );
  }

  const rawBody = await request.text();
  const sigValid = verifyResendWebhookSignature({
    rawBody,
    secret,
    id: request.headers.get("svix-id"),
    timestamp: request.headers.get("svix-timestamp"),
    signature: request.headers.get("svix-signature"),
  });

  if (!sigValid) {
    return noStoreJson(
      { error: "Invalid signature", code: "WEBHOOK_BAD_SIG" },
      401,
    );
  }

  let event: ResendEvent;
  try {
    event = JSON.parse(rawBody) as ResendEvent;
  } catch {
    return noStoreJson(
      { error: "Invalid JSON", code: "WEBHOOK_BAD_BODY" },
      400,
    );
  }

  const parsed = resendEventSchema.safeParse(event);
  if (!parsed.success) {
    return noStoreJson({ error: "Invalid webhook payload", code: "WEBHOOK_BAD_BODY" }, 400);
  }
  // SAFETY: the schema establishes the event/data fields consumed below.
  event = parsed.data as ResendEvent;

  const emailId = event.data.email_id;
  if (!emailId) {
    // Ignore events without email ID
    return noStoreJson({ ok: true, ignored: "no_email_id" });
  }

  try {
    // Look up delivery record
    const delivery = await getDeliveryByProviderId(emailId);
    if (!delivery) {
      // We may not have a record if this wasn't sent through our system
      return noStoreJson({ ok: true, ignored: "no_delivery_record" });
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

    return noStoreJson({ ok: true, type: eventType });
  } catch (err) {
    logger.error("Resend webhook processing failed", err);
    return noStoreJson({ error: "Webhook processing failed" }, 500);
  }
}
