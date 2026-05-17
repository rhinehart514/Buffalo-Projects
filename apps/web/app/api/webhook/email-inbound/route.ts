import { NextResponse } from "next/server";

import { enforce } from "@/lib/rateLimit";
import { verifyHmacSignature } from "@/lib/webhookSignature";
import { uploadEvidence } from "@/services/evidenceStorageService";
import {
  inboundMessageId,
  markInboundProcessed,
  recordInbound,
  resolveBuilderByEmail,
} from "@/services/inboundMessageService";
import { writeMetric } from "@/services/metricService";
import { enqueue } from "@/services/queue";
import { createWorkEntryIdempotent } from "@/services/workEntryService";
import { logger } from "@/utils/logger";

/**
 * POST /api/webhook/email-inbound
 * Provider: Resend (or Postmark) inbound webhook. Expects parsed email JSON.
 */
export async function POST(request: Request) {
  const secret = process.env["INBOUND_EMAIL_SECRET"];
  if (!secret) {
    return NextResponse.json(
      { error: "Not configured", code: "EVIDENCE_WEBHOOK_NOT_CONFIGURED" },
      { status: 500 },
    );
  }
  const rawBody = await request.text();
  const sig =
    request.headers.get("resend-signature") ??
    request.headers.get("x-resend-signature");
  const sigValid = verifyHmacSignature({
    rawBody,
    header: sig,
    secret,
    encoding: "hex",
  });
  if (!sigValid) {
    return NextResponse.json(
      { error: "Bad signature", code: "EVIDENCE_WEBHOOK_BAD_SIG" },
      { status: 401 },
    );
  }

  let body: EmailInboundBody;
  try {
    body = JSON.parse(rawBody) as EmailInboundBody;
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON", code: "EVIDENCE_WEBHOOK_BAD_BODY" },
      { status: 400 },
    );
  }

  const messageId = body.messageId ?? body.message_id ?? `email_${Date.now()}`;
  const from = (body.from ?? "").toLowerCase();
  const subject = body.subject ?? "";
  const text = body.text ?? "";

  const id = inboundMessageId("email", messageId);
  const builderId = from ? await resolveBuilderByEmail(from) : null;

  if (!builderId) {
    await recordInbound({
      id,
      channel: "email",
      from,
      subject,
      body: text,
      providerEventId: messageId,
    });
    await markInboundProcessed(id, "skipped-no-match");
    return NextResponse.json({ ok: true, matched: false });
  }

  const rl = await enforce("api.write", `email-inbound:${builderId}`);
  if (rl) {
    await recordInbound({
      id,
      channel: "email",
      from,
      subject,
      body: text,
      providerEventId: messageId,
      matchedBuilderId: builderId,
    });
    await markInboundProcessed(id, "failed", { processError: "rate-limited" });
    return NextResponse.json({ ok: false, rateLimited: true }, { status: 429 });
  }

  // Attachments
  const attachments: Array<{
    storagePath: string;
    mimeType: string;
    bytes: number;
    originalName?: string;
  }> = [];
  for (const att of body.attachments ?? []) {
    try {
      if (!att.content) {
        continue;
      }
      const buffer = Buffer.from(att.content, "base64");
      const up = await uploadEvidence({
        builderId,
        buffer,
        contentType: att.contentType ?? "application/octet-stream",
        ...(att.filename ? { originalName: att.filename } : {}),
      });
      attachments.push({
        storagePath: up.storagePath,
        mimeType: att.contentType ?? "application/octet-stream",
        bytes: up.bytes,
        ...(att.filename ? { originalName: att.filename } : {}),
      });
    } catch (err) {
      logger.warn("email attachment upload failed", err);
    }
  }

  const { created } = await recordInbound({
    id,
    channel: "email",
    from,
    subject,
    body: text,
    providerEventId: messageId,
    matchedBuilderId: builderId,
    attachments,
  });
  if (!created) {
    return NextResponse.json({ ok: true, duplicate: true });
  }

  // Parse "Receipt for $NN.NN" from subject → metric
  const receiptMatch = subject.match(/\$\s*(\d+(?:\.\d{1,2})?)/);
  if (receiptMatch) {
    const value = Number(receiptMatch[1]);
    if (Number.isFinite(value) && value > 0) {
      await writeMetric({
        builderId,
        label: "monthly_revenue",
        value,
        unit: "usd",
        source: "manual",
        sourceRef: messageId,
      });
    }
  }

  const workEntry = await createWorkEntryIdempotent(
    builderId,
    `email:${messageId}`,
    {
      source: "email",
      title: (subject || text).slice(0, 120) || "Email capture",
      visibility: "public",
      occurredAt: new Date(),
      ...(text ? { annotation: text.slice(0, 500) } : {}),
    },
  );

  await enqueue("agent.coach.draft", {
    builderId,
    source: "email",
    workEntryId: workEntry.id,
    reason: "email",
  });
  await markInboundProcessed(id, "created-milestone");

  return NextResponse.json({ ok: true, matched: true });
}

interface EmailInboundBody {
  messageId?: string;
  message_id?: string;
  from?: string;
  subject?: string;
  text?: string;
  html?: string;
  attachments?: Array<{
    filename?: string;
    contentType?: string;
    content?: string; // base64
  }>;
}
