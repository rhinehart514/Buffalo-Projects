import { createHash } from "crypto";

import {
  FieldValue,
  Timestamp,
  type DocumentData,
} from "firebase-admin/firestore";
import { z } from "zod";

import { isDiscoveryOrgActive } from "@/services/discoveryOrgAccess";
import { adminDb } from "@/services/firebaseAdmin";
import type { DiscoveryOrgType } from "@/domain/builderContract";

export interface DiscoveryOrg {
  type: DiscoveryOrgType | "other";
  verified: boolean;
  mcpEnabled: boolean;
  queryCount: number;
  queryLimit: number;
  queryWindowStartedAt: Date | null;
  queryWindowDays: number;
}

export interface DiscoveryOrgIdentity {
  orgId: string;
  org: DiscoveryOrg;
}

const discoveryOrgSchema = z.object({
  type: z
    .enum(["recruiter", "accelerator", "investor", "grant", "mentor", "other"])
    .catch("other"),
  verified: z.boolean().catch(false),
  mcpEnabled: z.boolean().catch(false),
  queryCount: z.number().catch(0),
  queryLimit: z.number().catch(100),
  queryWindowStartedAt: z
    .union([z.date(), z.instanceof(Timestamp)])
    .nullable()
    .catch(null),
  queryWindowDays: z.number().catch(30),
});

export function hashDiscoveryApiKey(apiKey: string): string {
  return createHash("sha256").update(apiKey).digest("hex");
}

function toDiscoveryOrg(data: DocumentData): DiscoveryOrg {
  const record = discoveryOrgSchema.parse(data);
  const queryWindowStartedAt =
    record.queryWindowStartedAt instanceof Timestamp
      ? record.queryWindowStartedAt.toDate()
      : record.queryWindowStartedAt;
  return {
    type: record.type,
    verified: record.verified,
    mcpEnabled: record.mcpEnabled,
    queryCount: record.queryCount,
    queryLimit: record.queryLimit,
    queryWindowStartedAt,
    queryWindowDays: record.queryWindowDays,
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
    .where("apiKeyHash", "==", hashDiscoveryApiKey(apiKey))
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
  options: { now?: Date } = {},
): Promise<DiscoveryOrgQueryReservation> {
  const now = options.now ?? new Date();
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
    const windowLengthMs = org.queryWindowDays * 24 * 60 * 60 * 1000;
    const windowExpired =
      org.queryWindowStartedAt === null ||
      now.getTime() - org.queryWindowStartedAt.getTime() >= windowLengthMs;
    const queryCount = windowExpired ? 0 : org.queryCount;
    if (queryCount >= org.queryLimit) {
      return { ok: false, reason: "quota-exceeded" };
    }

    const quotaUpdate: DocumentData = {
      queryCount: queryCount + 1,
      updatedAt: FieldValue.serverTimestamp(),
    };
    if (windowExpired) {
      quotaUpdate["queryWindowStartedAt"] = now;
    }
    transaction.update(orgRef, quotaUpdate);
    return { ok: true };
  });
}
