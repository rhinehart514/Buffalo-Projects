import { createHash } from "crypto";

import { createWorkEntryIdempotent } from "./workEntries";

import { applyWriteTrust } from "@/lib/writeTrust";

// ─── Normalize inbound payload → draft entry ─────────────────────────

export interface InboundWorkItem {
  title?: unknown;
  url?: unknown;
  occurredAt?: unknown;
  sourceRef?: unknown;
}

export interface NormalizedWorkItem {
  title: string;
  url?: string;
  occurredAt: Date;
  sourceRef: string;
}

/**
 * Validate + normalize an inbound body. `title` is required (never fabricated).
 * A missing `sourceRef` falls back to a stable hash of the payload so retries
 * stay idempotent; a missing/unparseable `occurredAt` defaults to now.
 * Returns null when the body has no usable title.
 */
export function normalizeInboundItem(
  body: InboundWorkItem,
): NormalizedWorkItem | null {
  const title =
    typeof body.title === "string" ? body.title.trim().slice(0, 200) : "";
  if (!title) {
    return null;
  }

  let url: string | undefined;
  if (typeof body.url === "string" && body.url.trim()) {
    try {
      const u = new URL(body.url.trim());
      if (u.protocol === "http:" || u.protocol === "https:") {
        url = u.toString();
      }
    } catch {
      url = undefined;
    }
  }

  let occurredAt = new Date();
  let occurredAtForRef = "";
  if (
    typeof body.occurredAt === "string" ||
    typeof body.occurredAt === "number"
  ) {
    const parsed = new Date(body.occurredAt);
    if (!Number.isNaN(parsed.getTime())) {
      occurredAt = parsed;
      occurredAtForRef = parsed.toISOString();
    }
  }

  const suppliedRef =
    typeof body.sourceRef === "string" ? body.sourceRef.trim() : "";
  const sourceRef =
    suppliedRef ||
    createHash("sha256")
      .update(`${title}|${url ?? ""}|${occurredAtForRef}`)
      .digest("hex")
      .slice(0, 32);

  return { title, occurredAt, sourceRef, ...(url ? { url } : {}) };
}

/**
 * Idempotently create a draft work entry from a normalized inbound item.
 * Source `"webhook"` is forced to a private, agent-drafted review draft by
 * write-trust. Exposed for tests.
 */
export async function createDraftFromInbound(
  builderId: string,
  item: NormalizedWorkItem,
): Promise<{ id: string; created: boolean }> {
  const trust = applyWriteTrust("webhook", "public");
  return createWorkEntryIdempotent(builderId, item.sourceRef, {
    source: "webhook",
    title: item.title,
    visibility: trust.visibility,
    agentDrafted: trust.agentDrafted,
    occurredAt: item.occurredAt,
    sourceRef: item.sourceRef,
    ...(item.url ? { evidenceLinks: [item.url] } : {}),
  });
}
