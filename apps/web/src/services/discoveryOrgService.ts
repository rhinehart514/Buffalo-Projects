import { createHash } from "crypto";

import { FieldValue } from "firebase-admin/firestore";

import { isDiscoveryOrgActive } from "@/services/discoveryOrgAccess";
import { adminDb } from "@/services/firebaseAdmin";
import type { DiscoveryOrgType } from "@/types/domain";

interface DiscoveryOrg {
  type: DiscoveryOrgType | "other";
  verified: boolean;
  mcpEnabled: boolean;
  queryCount: number;
  queryLimit: number;
}

export interface DiscoveryOrgIdentity {
  orgId: string;
  org: DiscoveryOrg;
}

function hashApiKey(apiKey: string): string {
  return createHash("sha256").update(apiKey).digest("hex");
}

function toDiscoveryOrg(data: Record<string, unknown>): DiscoveryOrg {
  return {
    type: (data["type"] as DiscoveryOrg["type"]) ?? "other",
    verified: data["verified"] === true,
    mcpEnabled: data["mcpEnabled"] === true,
    queryCount: (data["queryCount"] as number) ?? 0,
    queryLimit: (data["queryLimit"] as number) ?? 100,
  };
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
  const org = toDiscoveryOrg(doc.data());
  if (!isDiscoveryOrgActive(org)) {
    return null;
  }

  return {
    orgId: doc.id,
    org,
  };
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
