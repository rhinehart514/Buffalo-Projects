import { createHash } from "crypto";

import { FieldValue } from "firebase-admin/firestore";

import { isDiscoveryOrgActive } from "@/services/discoveryOrgAccess";
import { adminDb } from "@/services/firebaseAdmin";
import type { DiscoveryOrgType } from "@/types/domain";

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

export function hashDiscoveryApiKey(apiKey: string): string {
  return createHash("sha256").update(apiKey).digest("hex");
}

function toDiscoveryOrg(data: Record<string, unknown>): DiscoveryOrg {
  const rawWindowStart = data["queryWindowStartedAt"];
  const queryWindowStartedAt =
    rawWindowStart instanceof Date
      ? rawWindowStart
      : isDateLike(rawWindowStart)
        ? rawWindowStart.toDate()
        : null;
  return {
    type: (data["type"] as DiscoveryOrg["type"]) ?? "other",
    verified: data["verified"] === true,
    mcpEnabled: data["mcpEnabled"] === true,
    queryCount: (data["queryCount"] as number) ?? 0,
    queryLimit: (data["queryLimit"] as number) ?? 100,
    queryWindowStartedAt,
    queryWindowDays: (data["queryWindowDays"] as number) ?? 30,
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

    transaction.update(orgRef, {
      queryCount: queryCount + 1,
      ...(windowExpired ? { queryWindowStartedAt: now } : {}),
      updatedAt: FieldValue.serverTimestamp(),
    });
    return { ok: true };
  });
}
