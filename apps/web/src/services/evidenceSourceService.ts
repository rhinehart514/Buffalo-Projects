// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// EVIDENCE SOURCE SERVICE
// Persist per-builder OAuth / RSS / auth records. Tokens are encrypted
// at rest; never return encrypted values to the client.
// Storage: builders/{uid}/evidenceSources/{provider}
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { FieldValue, type Timestamp } from "firebase-admin/firestore";

import { decryptToken, encryptToken } from "@/lib/tokenEncryption";
import { adminDb } from "@/services/firebaseAdmin";
import type { EvidenceSource } from "@/types/accelerator";

type Provider = EvidenceSource["provider"];

function sourcesRef(builderId: string) {
  return adminDb
    .collection("builders")
    .doc(builderId)
    .collection("evidenceSources");
}

export interface UpsertEvidenceSourceInput {
  builderId: string;
  provider: Provider;
  externalId: string;
  externalHandle?: string;
  accessToken?: string;
  refreshToken?: string;
  tokenExpiresAt?: Date;
  scopes?: string[];
  webhookId?: string;
  status?: EvidenceSource["status"];
}

export async function upsertEvidenceSource(
  input: UpsertEvidenceSourceInput,
): Promise<void> {
  const ref = sourcesRef(input.builderId).doc(input.provider);
  const now = FieldValue.serverTimestamp();
  const data: Record<string, unknown> = {
    id: input.provider,
    builderId: input.builderId,
    provider: input.provider,
    externalId: input.externalId,
    status: input.status ?? "connected",
    connectedAt: now,
    syncCount: FieldValue.increment(0),
  };
  if (input.externalHandle) {
    data["externalHandle"] = input.externalHandle;
  }
  if (input.accessToken) {
    data["encryptedAccessToken"] = encryptToken(input.accessToken);
  }
  if (input.refreshToken) {
    data["encryptedRefreshToken"] = encryptToken(input.refreshToken);
  }
  if (input.tokenExpiresAt) {
    data["tokenExpiresAt"] = input.tokenExpiresAt;
  }
  if (input.scopes) {
    data["scopes"] = input.scopes;
  }
  if (input.webhookId) {
    data["webhookId"] = input.webhookId;
  }
  await ref.set(data, { merge: true });
}

export async function getEvidenceSource(
  builderId: string,
  provider: Provider,
): Promise<EvidenceSource | null> {
  const doc = await sourcesRef(builderId).doc(provider).get();
  if (!doc.exists) {
    return null;
  }
  return hydrate(doc.id, doc.data() as Record<string, unknown>);
}

export async function listEvidenceSources(
  builderId: string,
): Promise<EvidenceSource[]> {
  const snap = await sourcesRef(builderId).get();
  return snap.docs.map((d) =>
    hydrate(d.id, d.data() as Record<string, unknown>),
  );
}

/**
 * Strip encrypted tokens before serializing to the client.
 */
export function stripTokens(source: EvidenceSource): EvidenceSource {
  const clone = { ...source };
  delete clone.encryptedAccessToken;
  delete clone.encryptedRefreshToken;
  return clone;
}

export async function getDecryptedAccessToken(
  builderId: string,
  provider: Provider,
): Promise<string | null> {
  const source = await getEvidenceSource(builderId, provider);
  if (!source?.encryptedAccessToken) {
    return null;
  }
  return decryptToken(source.encryptedAccessToken);
}

export async function getDecryptedRefreshToken(
  builderId: string,
  provider: Provider,
): Promise<string | null> {
  const source = await getEvidenceSource(builderId, provider);
  if (!source?.encryptedRefreshToken) {
    return null;
  }
  return decryptToken(source.encryptedRefreshToken);
}

export async function markStatus(
  builderId: string,
  provider: Provider,
  status: EvidenceSource["status"],
  error?: string,
): Promise<void> {
  const updates: Record<string, unknown> = {
    status,
    lastSyncedAt: FieldValue.serverTimestamp(),
  };
  if (error) {
    updates["lastSyncError"] = error;
  } else {
    updates["lastSyncError"] = FieldValue.delete();
  }
  if (status === "disconnected") {
    updates["disconnectedAt"] = FieldValue.serverTimestamp();
    updates["encryptedAccessToken"] = FieldValue.delete();
    updates["encryptedRefreshToken"] = FieldValue.delete();
  }
  await sourcesRef(builderId).doc(provider).set(updates, { merge: true });
}

export async function incrementSyncCount(
  builderId: string,
  provider: Provider,
): Promise<void> {
  await sourcesRef(builderId)
    .doc(provider)
    .set(
      {
        syncCount: FieldValue.increment(1),
        lastSyncedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );
}

/**
 * For polling crons: return every builder+source connected for a given provider.
 * Uses a collectionGroup query on evidenceSources.
 */
export async function listConnectedForProvider(
  provider: Provider,
): Promise<EvidenceSource[]> {
  const snap = await adminDb
    .collectionGroup("evidenceSources")
    .where("provider", "==", provider)
    .where("status", "==", "connected")
    .get();
  return snap.docs.map((d) =>
    hydrate(d.id, d.data() as Record<string, unknown>),
  );
}

function hydrate(id: string, raw: Record<string, unknown>): EvidenceSource {
  const toDate = (v: unknown): Date | undefined => {
    if (!v) {
      return undefined;
    }
    if (v instanceof Date) {
      return v;
    }
    if (typeof (v as Timestamp).toDate === "function") {
      return (v as Timestamp).toDate();
    }
    return undefined;
  };
  return {
    id,
    builderId: raw["builderId"] as string,
    provider: raw["provider"] as Provider,
    status: (raw["status"] as EvidenceSource["status"]) ?? "connected",
    externalId: (raw["externalId"] as string) ?? "",
    externalHandle: raw["externalHandle"] as string | undefined,
    encryptedAccessToken: raw["encryptedAccessToken"] as string | undefined,
    encryptedRefreshToken: raw["encryptedRefreshToken"] as string | undefined,
    tokenExpiresAt: toDate(raw["tokenExpiresAt"]),
    scopes: raw["scopes"] as string[] | undefined,
    webhookId: raw["webhookId"] as string | undefined,
    lastSyncedAt: toDate(raw["lastSyncedAt"]),
    lastSyncError: raw["lastSyncError"] as string | undefined,
    syncCount: (raw["syncCount"] as number) ?? 0,
    connectedAt: toDate(raw["connectedAt"]) ?? new Date(),
    disconnectedAt: toDate(raw["disconnectedAt"]),
  };
}
