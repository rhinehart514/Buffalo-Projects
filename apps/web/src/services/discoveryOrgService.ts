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

export type DiscoveryOrgQueryReservation =
  | { ok: true }
  | { ok: false; reason: "quota-exceeded" | "unavailable" };

/**
 * Reserve quota before a discovery tool runs. The read and increment share one
 * Firestore transaction so concurrent calls cannot all consume the final slot.
 */
export async function reserveDiscoveryOrgQuery(
  orgId: string,
): Promise<DiscoveryOrgQueryReservation> {
  const orgRef = adminDb.collection("orgs").doc(orgId);
  return adminDb.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(orgRef);
    if (!snapshot.exists) {
      return { ok: false, reason: "unavailable" };
    }

    const org = toDiscoveryOrg(snapshot.data() ?? {});
    if (!isDiscoveryOrgActive(org)) {
      return { ok: false, reason: "unavailable" };
    }
    if (org.queryCount >= org.queryLimit) {
      return { ok: false, reason: "quota-exceeded" };
    }

    transaction.update(orgRef, {
      queryCount: org.queryCount + 1,
      updatedAt: FieldValue.serverTimestamp(),
    });
    return { ok: true };
  });
}
