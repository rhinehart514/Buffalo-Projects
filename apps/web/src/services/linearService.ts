// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// LINEAR SERVICE
//
// Linear is the cleanest webhook source: high-signal, narrow slice. A
// builder connects Linear once (OAuth), and on connect we AUTO-REGISTER a
// webhook (Linear's GraphQL `webhookCreate`) pointed at our endpoint. When
// an issue is completed or updated, Linear pushes a signed payload; we
// verify the signature, normalize, and create `source: "linear"` entries
// idempotently. Linear is clean → write-trust auto-keeps it (no draft).
//
// HONESTY: we only create an entry from a REAL Linear event we received and
// verified. Idempotency rides on the Linear entity id (issue id / the
// webhook delivery's data id) so retries and re-deliveries are safe noops.
//
// CREDENTIAL STORAGE (no shared-schema edit): Linear creds live as untyped
// fields on the builder Firestore doc — `linearAccessToken` (encrypted),
// `linearConnectedAt`, `linearWebhookId`, `linearWebhookSecret` (encrypted),
// `linearWorkspaceId`. We read/write the raw doc directly here rather than
// through the ordinary Builder profile patch, so integration credentials
// cannot cross that allowlisted write boundary.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { createHmac, randomBytes, timingSafeEqual } from "crypto";

import { FieldValue } from "firebase-admin/firestore";
import { z } from "zod";

import { readRemoteJson } from "./remoteResponse";

import { isBuilderAccountDisabled } from "@/domain/builderStatus";
import { decryptToken, encryptToken } from "@/lib/tokenEncryption";
import { adminDb } from "@/services/firebaseAdmin";

const LINEAR_OAUTH_TOKEN_URL = "https://api.linear.app/oauth/token";
const LINEAR_GRAPHQL_URL = "https://api.linear.app/graphql";
const LINEAR_TIMEOUT_MS = 10_000;
const MAX_LINEAR_RESPONSE_BYTES = 1_000_000;

// ── Stored credential shape (untyped on the builder doc) ─────────────

export interface LinearCredentials {
  linearAccessToken?: string; // encrypted
  linearConnectedAt?: string;
  linearWorkspaceId?: string;
  linearWorkspaceName?: string;
  linearWebhookId?: string;
  linearWebhookSecret?: string; // encrypted
}

function builderRef(builderId: string) {
  return adminDb.collection("builders").doc(builderId);
}

export async function storeLinearCredentials(
  builderId: string,
  creds: {
    accessToken: string;
    workspaceId?: string;
    workspaceName?: string;
    webhookId?: string;
    webhookSecret?: string;
  },
): Promise<void> {
  const updates: Record<string, unknown> = {
    linearAccessToken: encryptToken(creds.accessToken),
    linearConnectedAt: new Date().toISOString(),
    lastActiveAt: FieldValue.serverTimestamp(),
  };
  if (creds.workspaceId) {
    updates["linearWorkspaceId"] = creds.workspaceId;
  }
  if (creds.workspaceName) {
    updates["linearWorkspaceName"] = creds.workspaceName;
  }
  if (creds.webhookId) {
    updates["linearWebhookId"] = creds.webhookId;
  }
  if (creds.webhookSecret) {
    updates["linearWebhookSecret"] = encryptToken(creds.webhookSecret);
  }
  await builderRef(builderId).update(updates);
}

export async function clearLinearCredentials(builderId: string): Promise<void> {
  await builderRef(builderId).update({
    linearAccessToken: FieldValue.delete(),
    linearConnectedAt: FieldValue.delete(),
    linearWorkspaceId: FieldValue.delete(),
    linearWorkspaceName: FieldValue.delete(),
    linearWebhookId: FieldValue.delete(),
    linearWebhookSecret: FieldValue.delete(),
    lastActiveAt: FieldValue.serverTimestamp(),
  });
}

export async function getLinearCredentials(
  builderId: string,
): Promise<LinearCredentials | null> {
  const snap = await builderRef(builderId).get();
  if (!snap.exists) {
    return null;
  }
  const data = snap.data() as LinearCredentials | undefined;
  if (!data?.linearAccessToken) {
    return null;
  }
  return {
    linearAccessToken: data.linearAccessToken,
    linearConnectedAt: data.linearConnectedAt,
    linearWorkspaceId: data.linearWorkspaceId,
    linearWorkspaceName: data.linearWorkspaceName,
    linearWebhookId: data.linearWebhookId,
    linearWebhookSecret: data.linearWebhookSecret,
  };
}

/**
 * Resolve which builder a Linear webhook delivery belongs to. The payload
 * carries no builder id, but it DOES carry the `webhookId` we recorded at
 * connect — so we look the builder up by that, then verify the signature with
 * that builder's stored secret. Returns the builder id + their (encrypted)
 * credentials, or null if no builder owns this webhook.
 */
export async function findBuilderByLinearWebhookId(
  webhookId: string,
): Promise<{ builderId: string; creds: LinearCredentials } | null> {
  const snap = await adminDb
    .collection("builders")
    .where("linearWebhookId", "==", webhookId)
    .limit(1)
    .get();
  if (snap.empty) {
    return null;
  }
  const doc = snap.docs[0]!;
  const data = doc.data() as LinearCredentials & {
    status?: unknown;
    disabled?: unknown;
  };
  if (isBuilderAccountDisabled(data)) {
    return null;
  }
  return {
    builderId: doc.id,
    creds: {
      linearAccessToken: data.linearAccessToken,
      linearConnectedAt: data.linearConnectedAt,
      linearWorkspaceId: data.linearWorkspaceId,
      linearWorkspaceName: data.linearWorkspaceName,
      linearWebhookId: data.linearWebhookId,
      linearWebhookSecret: data.linearWebhookSecret,
    },
  };
}

/**
 * No-op kept for the connect flow's symmetry: the webhook id is the lookup
 * key (stored in `storeLinearCredentials`), so no separate lookup record is
 * needed. Left as a named step so the callback reads top-to-bottom.
 */
export function storeLinearWebhookLookup(
  _builderId: string,
  _plaintextSecret: string,
): Promise<void> {
  // Intentionally empty — see findBuilderByLinearWebhookId.
  void _builderId;
  void _plaintextSecret;
  return Promise.resolve();
}

export function openLinearAccessToken(creds: LinearCredentials): string | null {
  if (!creds.linearAccessToken) {
    return null;
  }
  try {
    return decryptToken(creds.linearAccessToken);
  } catch {
    return null;
  }
}

export function openLinearWebhookSecret(
  creds: LinearCredentials,
): string | null {
  if (!creds.linearWebhookSecret) {
    return null;
  }
  try {
    return decryptToken(creds.linearWebhookSecret);
  } catch {
    return null;
  }
}

// ── OAuth ────────────────────────────────────────────────────────────

export async function exchangeLinearCode(
  code: string,
  redirectUri: string,
): Promise<string | null> {
  const clientId = process.env["LINEAR_CLIENT_ID"];
  const clientSecret = process.env["LINEAR_CLIENT_SECRET"];
  if (!clientId || !clientSecret) {
    throw new Error("Linear OAuth not configured");
  }
  const res = await fetch(LINEAR_OAUTH_TOKEN_URL, {
    signal: AbortSignal.timeout(LINEAR_TIMEOUT_MS),
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      code,
      grant_type: "authorization_code",
      redirect_uri: redirectUri,
    }).toString(),
  });
  if (!res.ok) {
    return null;
  }
  const result = await readRemoteJson(
    res,
    z.object({ access_token: z.string().optional() }),
    MAX_LINEAR_RESPONSE_BYTES,
  );
  return result.ok ? (result.value.access_token ?? null) : null;
}

// ── GraphQL: workspace lookup + auto-register webhook ────────────────

async function linearGraphQL<T>(
  accessToken: string,
  query: string,
  schema: z.ZodType<T>,
  variables?: Record<string, unknown>,
): Promise<T | null> {
  const res = await fetch(LINEAR_GRAPHQL_URL, {
    signal: AbortSignal.timeout(LINEAR_TIMEOUT_MS),
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: accessToken,
    },
    body: JSON.stringify({ query, variables }),
  });
  if (!res.ok) {
    return null;
  }
  const result = await readRemoteJson(
    res,
    z.object({ data: schema.nullish(), errors: z.unknown().optional() }),
    MAX_LINEAR_RESPONSE_BYTES,
  );
  if (!result.ok || result.value.errors) {
    return null;
  }
  return result.value.data ?? null;
}

export async function fetchLinearViewer(
  accessToken: string,
): Promise<{ workspaceId?: string; workspaceName?: string } | null> {
  const data = await linearGraphQL(
    accessToken,
    `query { organization { id name } }`,
    z.object({
      organization: z
        .object({ id: z.string().optional(), name: z.string().optional() })
        .optional(),
    }),
  );
  if (!data?.organization) {
    return null;
  }
  return {
    ...(data.organization.id ? { workspaceId: data.organization.id } : {}),
    ...(data.organization.name
      ? { workspaceName: data.organization.name }
      : {}),
  };
}

/**
 * Auto-register a Linear webhook for this builder, pointed at our endpoint.
 * Mints a fresh per-builder secret so we can both verify signatures and
 * resolve which builder a delivery belongs to. Returns the webhook id +
 * secret on success.
 */
export async function registerLinearWebhook(
  accessToken: string,
  webhookUrl: string,
): Promise<{ webhookId: string; secret: string } | null> {
  const secret = randomBytes(24).toString("hex");
  const data = await linearGraphQL(
    accessToken,
    `mutation WebhookCreate($input: WebhookCreateInput!) {
      webhookCreate(input: $input) { success webhook { id } }
    }`,
    z.object({
      webhookCreate: z
        .object({
          success: z.boolean().optional(),
          webhook: z.object({ id: z.string().optional() }).optional(),
        })
        .optional(),
    }),
    {
      input: {
        url: webhookUrl,
        secret,
        // Issue lifecycle is the high-signal slice (completed / updated).
        resourceTypes: ["Issue"],
        label: "Buffalo Projects",
      },
    },
  );
  const id = data?.webhookCreate?.webhook?.id;
  if (!data?.webhookCreate?.success || !id) {
    return null;
  }
  return { webhookId: id, secret };
}

/** Delete a previously-registered Linear webhook (disconnect). Best-effort. */
export async function deleteLinearWebhook(
  accessToken: string,
  webhookId: string,
): Promise<boolean> {
  const data = await linearGraphQL(
    accessToken,
    `mutation WebhookDelete($id: String!) {
      webhookDelete(id: $id) { success }
    }`,
    z.object({
      webhookDelete: z.object({ success: z.boolean().optional() }).optional(),
    }),
    { id: webhookId },
  );
  return Boolean(data?.webhookDelete?.success);
}

// ── Webhook signature verification ───────────────────────────────────

/**
 * Verify a Linear webhook signature. Linear signs the raw request body with
 * HMAC-SHA256 keyed by the webhook secret and sends it as the
 * `linear-signature` header (hex). Constant-time compared.
 */
export function verifyLinearSignature(
  rawBody: string,
  signature: string | null,
  secret: string,
): boolean {
  if (!signature) {
    return false;
  }
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  try {
    const sig = Buffer.from(signature, "hex");
    const exp = Buffer.from(expected, "hex");
    return sig.length === exp.length && timingSafeEqual(sig, exp);
  } catch {
    return false;
  }
}

// ── Linear webhook payload normalization ─────────────────────────────

/** The slice of a Linear webhook payload we read. */
export interface LinearWebhookPayload {
  action?: string; // "create" | "update" | "remove"
  type?: string; // "Issue"
  createdAt?: string;
  webhookId?: string;
  data?: {
    id?: string;
    title?: string;
    description?: string;
    url?: string;
    completedAt?: string;
    updatedAt?: string;
    state?: { name?: string; type?: string }; // type: "completed" | "started" | ...
    project?: { id?: string; name?: string };
  };
}

export interface NormalizedLinearEntry {
  sourceRef: string;
  title: string;
  occurredAt: Date;
  url?: string;
  annotation?: string;
  /** Linear project name, for matching to a Buffalo project where possible. */
  linearProjectName?: string;
}

/**
 * Normalize a verified Linear webhook payload into a work entry, or null if
 * it isn't a keep-worthy event. We keep:
 *  - an issue that just moved into a "completed" state (the strongest signal)
 *  - an issue create/update with a completedAt timestamp
 * We drop create/update events that aren't done — a backlog ticket isn't
 * shipped work. Honest: only a real completion becomes a record entry.
 */
export function normalizeLinearWebhook(
  payload: LinearWebhookPayload,
): NormalizedLinearEntry | null {
  const data = payload.data;
  if (payload.type !== "Issue" || !data?.id) {
    return null;
  }

  const isCompleted =
    data.state?.type === "completed" || Boolean(data.completedAt);
  if (!isCompleted) {
    return null;
  }

  const occurredRaw =
    data.completedAt ?? data.updatedAt ?? payload.createdAt ?? undefined;
  const occurredAt = occurredRaw ? new Date(occurredRaw) : new Date();
  if (Number.isNaN(occurredAt.getTime())) {
    return null;
  }

  const title = (data.title ?? "").trim() || "Completed a Linear issue";

  return {
    // Idempotent on the issue id — re-deliveries of the same completion are a
    // safe noop in createWorkEntryIdempotent.
    sourceRef: `linear:issue:${data.id}`,
    title: title.slice(0, 160),
    occurredAt,
    ...(data.url ? { url: data.url } : {}),
    ...(data.description ? { annotation: data.description.slice(0, 500) } : {}),
    ...(data.project?.name ? { linearProjectName: data.project.name } : {}),
  };
}
