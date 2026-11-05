import { randomBytes } from "crypto";

import {
  FieldValue,
  Timestamp,
  type DocumentData,
} from "firebase-admin/firestore";
import { z } from "zod";

import type { DiscoveryOrgType } from "@/domain/builderContract";
import { hashDiscoveryApiKey } from "@/services/discoveryOrgService";
import { adminDb } from "@/services/firebaseAdmin";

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

function dateString(value: Date | Timestamp | null): string | null {
  if (value instanceof Date) {
    return value.toISOString();
  }
  return value?.toDate().toISOString() ?? null;
}

const adminRecordSchema = z.object({
  name: z.string().optional(),
  type: z
    .enum(["recruiter", "accelerator", "investor", "grant", "mentor", "other"])
    .catch("other"),
  domain: z.string().nullable().catch(null),
  verified: z.boolean().catch(false),
  mcpEnabled: z.boolean().catch(false),
  queryCount: z.number().catch(0),
  queryLimit: z.number().catch(100),
  queryWindowDays: z.number().catch(30),
  queryWindowStartedAt: z
    .union([z.date(), z.instanceof(Timestamp)])
    .nullable()
    .catch(null),
  apiKeyPrefix: z.string().nullable().catch(null),
});

function toAdminRecord(
  id: string,
  data: DocumentData,
): DiscoveryOrgAdminRecord {
  const record = adminRecordSchema.parse(data);
  return {
    id,
    name: record.name ?? id,
    type: record.type,
    domain: record.domain,
    verified: record.verified,
    mcpEnabled: record.mcpEnabled,
    queryCount: record.queryCount,
    queryLimit: record.queryLimit,
    queryWindowDays: record.queryWindowDays,
    queryWindowStartedAt: dateString(record.queryWindowStartedAt),
    apiKeyPrefix: record.apiKeyPrefix,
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
  const updates: DocumentData = { updatedAt: FieldValue.serverTimestamp() };
  if (patch.verified !== undefined) {
    updates["verified"] = patch.verified;
  }
  if (patch.mcpEnabled !== undefined) {
    updates["mcpEnabled"] = patch.mcpEnabled;
  }
  if (patch.queryLimit !== undefined) {
    updates["queryLimit"] = patch.queryLimit;
  }
  if (patch.resetQuota) {
    updates["queryCount"] = 0;
    updates["queryWindowStartedAt"] = now;
  }
  await ref.update(updates);
  const next: DocumentData = {
    ...snapshot.data(),
    ...patch,
  };
  if (patch.resetQuota) {
    next["queryCount"] = 0;
    next["queryWindowStartedAt"] = now;
  }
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
