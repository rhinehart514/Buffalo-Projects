import { randomBytes } from "crypto";

import { FieldValue } from "firebase-admin/firestore";

import { hashDiscoveryApiKey } from "@/services/discoveryOrgService";
import { adminDb } from "@/services/firebaseAdmin";
import type { DiscoveryOrgType } from "@/types/domain";

export interface DiscoveryOrgAdminRecord {
  id: string;
  name: string;
  type: DiscoveryOrgType | "other";
  domain: string | null;
  verified: boolean;
  mcpEnabled: boolean;
  queryCount: number;
  queryLimit: number;
  queryWindowDays: number;
  queryWindowStartedAt: string | null;
  apiKeyPrefix: string | null;
}

export interface CreateDiscoveryOrgInput {
  name: string;
  type: DiscoveryOrgType | "other";
  domain?: string | null;
  queryLimit: number;
}

interface DateLike {
  toDate(): Date;
}

function isDateLike(value: unknown): value is DateLike {
  return (
    Boolean(value) &&
    typeof value === "object" &&
    typeof (value as { toDate?: unknown }).toDate === "function"
  );
}

function dateString(value: unknown): string | null {
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (isDateLike(value)) {
    return value.toDate().toISOString();
  }
  return null;
}

function toAdminRecord(
  id: string,
  data: Record<string, unknown>,
): DiscoveryOrgAdminRecord {
  return {
    id,
    name: typeof data["name"] === "string" ? data["name"] : id,
    type:
      typeof data["type"] === "string"
        ? (data["type"] as DiscoveryOrgAdminRecord["type"])
        : "other",
    domain: typeof data["domain"] === "string" ? data["domain"] : null,
    verified: data["verified"] === true,
    mcpEnabled: data["mcpEnabled"] === true,
    queryCount: typeof data["queryCount"] === "number" ? data["queryCount"] : 0,
    queryLimit:
      typeof data["queryLimit"] === "number" ? data["queryLimit"] : 100,
    queryWindowDays:
      typeof data["queryWindowDays"] === "number"
        ? data["queryWindowDays"]
        : 30,
    queryWindowStartedAt: dateString(data["queryWindowStartedAt"]),
    apiKeyPrefix:
      typeof data["apiKeyPrefix"] === "string" ? data["apiKeyPrefix"] : null,
  };
}

function generateApiKey() {
  const apiKey = `bd_live_${randomBytes(32).toString("base64url")}`;
  return {
    apiKey,
    apiKeyHash: hashDiscoveryApiKey(apiKey),
    apiKeyPrefix: `${apiKey.slice(0, 16)}…`,
  };
}

export async function listDiscoveryOrgsForAdmin() {
  const snapshot = await adminDb.collection("orgs").get();
  return snapshot.docs
    .map((doc) => toAdminRecord(doc.id, doc.data()))
    .sort((left, right) => left.name.localeCompare(right.name));
}

export async function createDiscoveryOrg(input: CreateDiscoveryOrgInput) {
  const ref = adminDb.collection("orgs").doc();
  const key = generateApiKey();
  const now = new Date();
  await ref.set({
    name: input.name,
    type: input.type,
    domain: input.domain ?? null,
    verified: true,
    mcpEnabled: true,
    queryCount: 0,
    queryLimit: input.queryLimit,
    queryWindowDays: 30,
    queryWindowStartedAt: now,
    apiKeyHash: key.apiKeyHash,
    apiKeyPrefix: key.apiKeyPrefix,
    keyIssuedAt: now,
    createdAt: now,
    updatedAt: now,
  });
  return {
    org: toAdminRecord(ref.id, {
      ...input,
      verified: true,
      mcpEnabled: true,
      queryCount: 0,
      queryWindowDays: 30,
      queryWindowStartedAt: now,
      apiKeyPrefix: key.apiKeyPrefix,
    }),
    apiKey: key.apiKey,
  };
}

export async function updateDiscoveryOrg(
  orgId: string,
  patch: {
    verified?: boolean;
    mcpEnabled?: boolean;
    queryLimit?: number;
    resetQuota?: boolean;
  },
) {
  const ref = adminDb.collection("orgs").doc(orgId);
  const snapshot = await ref.get();
  if (!snapshot.exists) {
    return null;
  }
  const now = new Date();
  await ref.update({
    ...(patch.verified === undefined ? {} : { verified: patch.verified }),
    ...(patch.mcpEnabled === undefined ? {} : { mcpEnabled: patch.mcpEnabled }),
    ...(patch.queryLimit === undefined ? {} : { queryLimit: patch.queryLimit }),
    ...(patch.resetQuota ? { queryCount: 0, queryWindowStartedAt: now } : {}),
    updatedAt: FieldValue.serverTimestamp(),
  });
  const next = {
    ...snapshot.data(),
    ...patch,
    ...(patch.resetQuota ? { queryCount: 0, queryWindowStartedAt: now } : {}),
  };
  return toAdminRecord(orgId, next);
}

export async function reissueDiscoveryOrgKey(orgId: string) {
  const ref = adminDb.collection("orgs").doc(orgId);
  const snapshot = await ref.get();
  if (!snapshot.exists) {
    return null;
  }
  const key = generateApiKey();
  await ref.update({
    apiKeyHash: key.apiKeyHash,
    apiKeyPrefix: key.apiKeyPrefix,
    keyIssuedAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });
  return { apiKey: key.apiKey, apiKeyPrefix: key.apiKeyPrefix };
}
