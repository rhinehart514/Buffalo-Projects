import { createHash, randomBytes } from "crypto";

import { FieldValue } from "firebase-admin/firestore";

import { adminDb } from "@/services/firebaseAdmin";
import type { DiscoveryOrgType } from "@/types/accelerator";

export type DiscoveryOrgPlan = "free" | "pro" | "enterprise";

export interface DiscoveryOrg {
  id: string;
  name: string;
  type: DiscoveryOrgType | "other";
  domain: string;
  verified: boolean;
  apiKeyPrefix: string;
  mcpEnabled: boolean;
  plan: DiscoveryOrgPlan;
  queryCount: number;
  queryLimit: number;
  primaryContact: {
    email: string;
    name: string;
  };
}

export interface DiscoveryOrgIdentity {
  orgId: string;
  org: DiscoveryOrg;
}

const ORG_TYPES = [
  "recruiter",
  "accelerator",
  "investor",
  "grant",
  "mentor",
  "other",
] as const;

function hashApiKey(apiKey: string): string {
  return createHash("sha256").update(apiKey).digest("hex");
}

function generateApiKey(): string {
  return `bd_live_${randomBytes(24).toString("hex")}`;
}

function getDomain(email: string): string {
  return email.split("@")[1]?.toLowerCase() ?? "";
}

function toDiscoveryOrg(
  id: string,
  data: Record<string, unknown>,
): DiscoveryOrg {
  const primaryContact = data["primaryContact"] as
    | { email?: string; name?: string }
    | undefined;
  return {
    id,
    name: (data["name"] as string) ?? "",
    type: (data["type"] as DiscoveryOrg["type"]) ?? "other",
    domain: (data["domain"] as string) ?? "",
    verified: data["verified"] === true,
    apiKeyPrefix: (data["apiKeyPrefix"] as string) ?? "",
    mcpEnabled: data["mcpEnabled"] === true,
    plan: (data["plan"] as DiscoveryOrgPlan) ?? "free",
    queryCount: (data["queryCount"] as number) ?? 0,
    queryLimit: (data["queryLimit"] as number) ?? 100,
    primaryContact: {
      email: primaryContact?.email ?? "",
      name: primaryContact?.name ?? "",
    },
  };
}

export async function createDiscoveryOrg(input: {
  name: string;
  type: string;
  contactName: string;
  email: string;
}): Promise<{ org: DiscoveryOrg; apiKey: string }> {
  const email = input.email.trim().toLowerCase();
  const apiKey = generateApiKey();
  const ref = adminDb.collection("orgs").doc();
  const type = ORG_TYPES.includes(input.type as DiscoveryOrg["type"])
    ? (input.type as DiscoveryOrg["type"])
    : "other";

  const payload = {
    name: input.name.trim(),
    type,
    domain: getDomain(email),
    verified: false,
    apiKeyHash: hashApiKey(apiKey),
    apiKeyPrefix: apiKey.slice(0, 12),
    mcpEnabled: false,
    plan: "free",
    queryCount: 0,
    queryLimit: 100,
    primaryContact: {
      email,
      name: input.contactName.trim(),
    },
    createdAt: FieldValue.serverTimestamp(),
  };

  await ref.set(payload);
  return { org: toDiscoveryOrg(ref.id, payload), apiKey };
}

export async function verifyDiscoveryOrgRequest(
  request: Request,
): Promise<DiscoveryOrgIdentity | null> {
  const authHeader = request.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer bd_live_")) {
    return null;
  }

  const apiKey = authHeader.slice(7).trim();
  const snap = await adminDb
    .collection("orgs")
    .where("apiKeyHash", "==", hashApiKey(apiKey))
    .limit(1)
    .get();

  if (snap.empty) {
    return null;
  }

  const doc = snap.docs[0]!;
  return {
    orgId: doc.id,
    org: toDiscoveryOrg(doc.id, doc.data()),
  };
}

export async function regenerateDiscoveryOrgApiKey(
  orgId: string,
): Promise<{ apiKey: string; apiKeyPrefix: string }> {
  const apiKey = generateApiKey();
  const apiKeyPrefix = apiKey.slice(0, 12);
  await adminDb
    .collection("orgs")
    .doc(orgId)
    .update({
      apiKeyHash: hashApiKey(apiKey),
      apiKeyPrefix,
      updatedAt: FieldValue.serverTimestamp(),
    });
  return { apiKey, apiKeyPrefix };
}

export async function incrementDiscoveryOrgUsage(orgId: string): Promise<void> {
  await adminDb
    .collection("orgs")
    .doc(orgId)
    .update({
      queryCount: FieldValue.increment(1),
      updatedAt: FieldValue.serverTimestamp(),
    });
}
