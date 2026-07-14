import { NextResponse } from "next/server";

import { getBuilderProjects } from "@/services/domainService";
import {
  findBuilderByLinearWebhookId,
  normalizeLinearWebhook,
  openLinearWebhookSecret,
  verifyLinearSignature,
  type LinearWebhookPayload,
} from "@/services/linearService";
import { createManualWorkEntry } from "@/services/workEntryService";
import { logger } from "@/utils/logger";

/**
 * POST /api/linear/webhook
 *
 * Receives Linear webhook deliveries (auto-registered at connect). Thin
 * handler: resolve the owning builder by `webhookId`, verify the signature
 * with that builder's stored secret, normalize, and create a `source:
 * "linear"` entry idempotently. Linear is clean/high-signal → write-trust
 * auto-keeps it (no draft). We match to a Buffalo project where the Linear
 * project name lines up.
 *
 * HONESTY: an entry is created only from a real, signature-verified
 * completion event. Returns 2xx fast so Linear doesn't retry needlessly.
 */
export async function POST(request: Request) {
  // Read the raw body first — signature verification is over the exact bytes.
  const rawBody = await request.text();
  const signature = request.headers.get("linear-signature");

  let payload: LinearWebhookPayload;
  try {
    payload = JSON.parse(rawBody) as LinearWebhookPayload;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const webhookId = payload.webhookId;
  if (!webhookId) {
    return NextResponse.json({ error: "Missing webhookId" }, { status: 400 });
  }

  const owner = await findBuilderByLinearWebhookId(webhookId);
  if (!owner) {
    // Unknown webhook — likely a stale registration after a disconnect.
    return NextResponse.json({ ok: true, ignored: "unknown_webhook" });
  }

  const secret = openLinearWebhookSecret(owner.creds);
  if (!secret) {
    logger.warn("Linear webhook: builder secret unreadable", {
      builderId: owner.builderId,
    });
    return NextResponse.json({ error: "Secret unavailable" }, { status: 500 });
  }

  if (!verifyLinearSignature(rawBody, signature, secret)) {
    logger.warn("Linear webhook: bad signature", {
      builderId: owner.builderId,
    });
    return NextResponse.json({ error: "Bad signature" }, { status: 401 });
  }

  const normalized = normalizeLinearWebhook(payload);
  if (!normalized) {
    // A non-completion update (e.g. a backlog edit) — verified, just not
    // record-worthy. Acknowledge so Linear doesn't retry.
    return NextResponse.json({ ok: true, kept: false });
  }

  try {
    // Match to a Buffalo project by Linear project name, when present.
    let projectId: string | undefined;
    if (normalized.linearProjectName) {
      const projects = await getBuilderProjects(owner.builderId);
      const wanted = normalized.linearProjectName.trim().toLowerCase();
      projectId = projects.find(
        (p) => p.title.trim().toLowerCase() === wanted,
      )?.id;
    }

    // source: "linear" → write-trust auto-keeps (clean/high-signal).
    // Idempotent on the issue id via sourceRef.
    await createManualWorkEntry(owner.builderId, {
      title: normalized.title,
      source: "linear",
      sourceRef: normalized.sourceRef,
      ...(projectId ? { projectId } : {}),
      ...(normalized.annotation ? { annotation: normalized.annotation } : {}),
      rawUrl: normalized.url,
      visibility: "private",
      occurredAt: normalized.occurredAt,
      providerData: {
        linearIssueUrl: normalized.url,
        linearProjectName: normalized.linearProjectName,
      },
    });

    return NextResponse.json({ ok: true, kept: true });
  } catch (err) {
    logger.error("Linear webhook: failed to create entry", err);
    return NextResponse.json({ error: "Processing failed" }, { status: 500 });
  }
}
