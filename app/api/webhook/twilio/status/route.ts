import { NextResponse } from "next/server";

import { verifyTwilioSignature } from "@/lib/twilioSignature";
import {
  getDeliveryByProviderId,
  recordBounce,
  updateDeliveryStatus,
} from "@/services/outboundNotificationService";
import { logger } from "@/utils/logger";

/**
 * POST /api/webhook/twilio/status
 * Twilio delivery status callbacks: delivered, failed, undelivered.
 */
export async function POST(request: Request) {
  const authToken = process.env["TWILIO_AUTH_TOKEN"];
  const publicUrl = process.env["TWILIO_STATUS_WEBHOOK_URL"] ?? request.url;

  if (!authToken) {
    logger.warn("TWILIO_AUTH_TOKEN not configured");
    return NextResponse.json(
      { error: "Not configured", code: "WEBHOOK_NOT_CONFIGURED" },
      { status: 500 },
    );
  }

  const rawBody = await request.text();
  const params = Object.fromEntries(new URLSearchParams(rawBody));
  const signature = request.headers.get("x-twilio-signature");

  if (
    !verifyTwilioSignature({
      url: publicUrl,
      params,
      signature,
      authToken,
    })
  ) {
    return NextResponse.json(
      { error: "Invalid signature", code: "WEBHOOK_BAD_SIG" },
      { status: 401 },
    );
  }

  const messageSid = params["MessageSid"];
  const messageStatus = params["MessageStatus"];
  const errorCode = params["ErrorCode"];
  const to = params["To"];

  if (!messageSid) {
    return NextResponse.json({ ok: true, ignored: "no_message_sid" });
  }

  // Look up delivery record
  const delivery = await getDeliveryByProviderId(messageSid);
  if (!delivery) {
    // We may not have a record if this wasn't sent through our system
    return NextResponse.json({ ok: true, ignored: "no_delivery_record" });
  }

  switch (messageStatus) {
    case "delivered":
      await updateDeliveryStatus(delivery.id, {
        status: "delivered",
        deliveredAt: new Date(),
      });
      break;

    case "sent":
      // Intermediate status - message left Twilio, not yet delivered
      await updateDeliveryStatus(delivery.id, {
        status: "sent",
        sentAt: new Date(),
      });
      break;

    case "failed":
    case "undelivered": {
      // Check if this is a hard failure (invalid number, blocked, etc.)
      // Error codes: https://www.twilio.com/docs/api/errors
      const hardFailureCodes = [
        "30003", // Unreachable destination handset
        "30004", // Message blocked
        "30005", // Unknown destination handset
        "30006", // Landline or unreachable carrier
        "21211", // Invalid phone number
      ];

      const isHardFailure = errorCode && hardFailureCodes.includes(errorCode);

      await updateDeliveryStatus(delivery.id, {
        status: "failed",
        failedAt: new Date(),
        lastError: `Twilio error ${errorCode || messageStatus}`,
      });

      if (isHardFailure && to) {
        await recordBounce({
          address: to,
          channel: "sms",
          bounceType: "hard",
          providerMessageId: messageSid,
          providerReason: `Error code: ${errorCode}`,
          deliveryId: delivery.id,
        });
      }
      break;
    }

    case "queued":
    case "sending":
      // Intermediate statuses - no action needed
      break;

    default:
      logger.info("twilio webhook ignored status", { status: messageStatus });
  }

  return NextResponse.json({ ok: true, status: messageStatus });
}
