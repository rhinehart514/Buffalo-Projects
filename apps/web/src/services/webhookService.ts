// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// INBOUND WEBHOOK SERVICE
//
// The universal aggregator (Phase 2 keep-alive): one POST endpoint per builder
// that accepts a normalized work item from ANYTHING that can fire an HTTP
// request — Zapier, an n8n flow, a cron, a custom script, the MCP/CLI path.
// Two universal nets (RSS + this webhook) beat a pile of per-app OAuth
// integrations.
//
// AUTH: a per-builder webhook token in the URL path authenticates the caller.
// The token is minted/stored like the api-key (hash stored, plaintext shown
// once) so we never need the builder logged in to receive a write.
//
// WRITE PATH: inbound items arrive as DRAFTS. The `"webhook"` source maps to
// "draft" in `writeTrust.ts`, so every item lands private + agent-drafted for
// the owner to keep or discard. An untrusted net never auto-publishes.
//
// IDEMPOTENT: keyed on a caller-supplied stable `sourceRef`, falling back to a
// hash of the payload — so a re-delivered webhook creates each item at most once.
//
// STORAGE: the token hash lives on the builder doc at `webhookTokenHash`
// (alongside `apiKeyHash`).
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { createHash, randomBytes } from "crypto";

import { isBuilderAccountDisabled } from "@/domain/builderStatus";
import { applyWriteTrust } from "@/lib/writeTrust";
import { adminDb } from "@/services/firebaseAdmin";
import { createWorkEntryIdempotent } from "@/services/workEntryService";

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/**
 * Mint (or rotate) a builder's inbound webhook token. Stores only the hash;
 * returns the plaintext once. Prefixed `wh_` to disambiguate from `bp_` api keys.
 */
export async function mintWebhookToken(builderId: string): Promise<string> {
  const token = `wh_${randomBytes(16).toString("hex")}`;
  await adminDb
    .collection("builders")
    .doc(builderId)
    .update({ webhookTokenHash: hashToken(token) });
  return token;
}

/** Whether a builder already has a webhook token (for the settings UI state). */
export async function hasWebhookToken(builderId: string): Promise<boolean> {
  const snap = await adminDb.collection("builders").doc(builderId).get();
  return Boolean(
    (snap.data() as { webhookTokenHash?: string })?.webhookTokenHash,
  );
}

/**
 * Resolve a webhook token to a builder id, or null when it matches nobody.
 * Token must start with `wh_`. Lookup is by stored hash.
 */
export async function builderIdForWebhookToken(
  token: string,
): Promise<string | null> {
  if (!token || !token.startsWith("wh_")) {
    return null;
  }
  const snap = await adminDb
    .collection("builders")
    .where("webhookTokenHash", "==", hashToken(token))
    .limit(1)
    .get();
  if (snap.empty) {
    return null;
  }
  const builder = snap.docs[0]!;
  if (isBuilderAccountDisabled(builder.data())) {
    return null;
  }
  return builder.id;
}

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
