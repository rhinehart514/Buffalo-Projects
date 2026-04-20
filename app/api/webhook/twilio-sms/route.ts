import { NextResponse } from "next/server";

import { enforce } from "@/lib/rateLimit";
import { verifyTwilioSignature } from "@/lib/twilioSignature";
import { uploadEvidence } from "@/services/evidenceStorageService";
import {
  inboundMessageId,
  markInboundProcessed,
  recordInbound,
  resolveBuilderByPhone,
} from "@/services/inboundMessageService";
import { enqueue } from "@/services/queue";
import { createWorkEntryIdempotent } from "@/services/workEntryService";
import { logger } from "@/utils/logger";

/**
 * POST /api/webhook/twilio-sms — receive SMS bodies from Twilio.
 *
 * Twilio posts `application/x-www-form-urlencoded`. Responds with TwiML
 * so the builder sees a confirmation.
 */
export async function POST(request: Request) {
  const authToken = process.env["TWILIO_AUTH_TOKEN"];
  const publicUrl = process.env["TWILIO_WEBHOOK_URL"] ?? request.url;
  if (!authToken) {
    logger.error("TWILIO_AUTH_TOKEN not set");
    return textmlError("Server not configured");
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
    return new NextResponse("Forbidden", { status: 403 });
  }

  const messageSid = params["MessageSid"] ?? `sms_${Date.now()}`;
  const from = params["From"] ?? "";
  const body = params["Body"] ?? "";
  const numMedia = Number(params["NumMedia"] ?? "0");

  const id = inboundMessageId("sms", messageSid);
  const builderId = from ? await resolveBuilderByPhone(from) : null;

  if (!builderId) {
    await recordInbound({
      id,
      channel: "sms",
      from,
      body,
      providerEventId: messageSid,
    });
    await markInboundProcessed(id, "skipped-no-match");
    return twiml(
      "Number not linked. Go to buffaloprojects.com/link to register.",
    );
  }

  // Cap ingestion rate per builder.
  const rl = await enforce("api.write", `sms-inbound:${builderId}`);
  if (rl) {
    await recordInbound({
      id,
      channel: "sms",
      from,
      body,
      providerEventId: messageSid,
      matchedBuilderId: builderId,
    });
    await markInboundProcessed(id, "failed", { processError: "rate-limited" });
    return twiml("Slow down — we're getting a lot from this number.");
  }

  // Download Twilio media to our storage.
  const attachments: Array<{
    storagePath: string;
    mimeType: string;
    bytes: number;
  }> = [];
  const accountSid = process.env["TWILIO_ACCOUNT_SID"] ?? "";
  for (let i = 0; i < Math.min(numMedia, 10); i++) {
    const url = params[`MediaUrl${i}`];
    const mimeType =
      params[`MediaContentType${i}`] ?? "application/octet-stream";
    if (!url) {
      continue;
    }
    try {
      const auth = Buffer.from(`${accountSid}:${authToken}`).toString("base64");
      const res = await fetch(url, {
        headers: { Authorization: `Basic ${auth}` },
      });
      if (!res.ok) {
        continue;
      }
      const buffer = Buffer.from(await res.arrayBuffer());
      const up = await uploadEvidence({
        builderId,
        buffer,
        contentType: mimeType,
      });
      attachments.push({
        storagePath: up.storagePath,
        mimeType,
        bytes: up.bytes,
      });
    } catch (err) {
      logger.warn("twilio media fetch failed", err);
    }
  }

  const { created } = await recordInbound({
    id,
    channel: "sms",
    from,
    body,
    providerEventId: messageSid,
    matchedBuilderId: builderId,
    attachments,
  });
  if (!created) {
    return twiml("Already logged.");
  }

  const workEntry = await createWorkEntryIdempotent(
    builderId,
    `sms:${messageSid}`,
    {
      source: "sms",
      title: body.slice(0, 120) || "SMS capture",
      visibility: "public",
      occurredAt: new Date(),
      ...(attachments.length
        ? { annotation: `${attachments.length} media` }
        : {}),
    },
  );

  await enqueue("agent.coach.draft", {
    builderId,
    source: "sms",
    workEntryId: workEntry.id,
    reason: "sms",
  });
  await markInboundProcessed(id, "created-milestone");

  return twiml("Logged. Review at buffaloprojects.com/dashboard/coach");
}

function twiml(message: string): NextResponse {
  const escaped = message.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  return new NextResponse(
    `<?xml version="1.0"?>\n<Response><Message>${escaped}</Message></Response>`,
    { status: 200, headers: { "Content-Type": "text/xml; charset=utf-8" } },
  );
}

function textmlError(message: string): NextResponse {
  return new NextResponse(message, { status: 500 });
}
