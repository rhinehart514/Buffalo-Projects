// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BUFFALO PROJECTS — OPPORTUNITY SERVICE
// Firestore CRUD for opportunities collection
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { FieldValue } from "firebase-admin/firestore";

import { adminDb } from "@/services/firebaseAdmin";
import type { Opportunity } from "@/types/accelerator";

// ── Helpers ─────────────────────────────────────────────────────────

function getTimestamp(d: unknown): number {
  if (d instanceof Date) {
    return d.getTime();
  }
  if (d && typeof d === "object" && "toDate" in d) {
    return (d as { toDate: () => Date }).toDate().getTime();
  }
  if (typeof d === "string") {
    return new Date(d).getTime() || 0;
  }
  return Number(d ?? 0);
}

function scoreOpportunity(
  opp: Opportunity,
  tags: string[],
  seekingTypes?: string[],
): number {
  let score = 0;
  for (const oppTag of opp.tags ?? []) {
    const oppTagLower = oppTag.toLowerCase();
    for (const builderTag of tags) {
      const builderTagLower = builderTag.toLowerCase();
      if (oppTagLower === builderTagLower) {
        score += 10;
      } else if (
        oppTagLower.includes(builderTagLower) ||
        builderTagLower.includes(oppTagLower)
      ) {
        score += 5;
      }
    }
  }
  if (seekingTypes?.length && seekingTypes.includes(opp.type)) {
    score += 15;
  }
  const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  if (getTimestamp(opp.createdAt) > sevenDaysAgo) {
    score += 5;
  }
  if (opp.deadline) {
    score += 3;
  }
  return score;
}

// ── CRUD ────────────────────────────────────────────────────────────

export async function getOpportunity(id: string): Promise<Opportunity | null> {
  const snap = await adminDb.collection("opportunities").doc(id).get();
  if (!snap.exists) {
    return null;
  }
  const opp = { id: snap.id, ...snap.data() } as Opportunity;
  if (!opp.active) {
    return null;
  }
  if (opp.status && opp.status !== "approved") {
    return null;
  }
  return opp;
}

export async function listOpportunities(
  active?: boolean,
): Promise<Opportunity[]> {
  const ref = adminDb.collection("opportunities");
  const q =
    active !== undefined
      ? ref.where("active", "==", active)
      : ref.orderBy("createdAt", "desc");
  const snap = await q.get();
  const docs = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Opportunity);
  if (active !== undefined) {
    docs.sort((a, b) => {
      const aTime = getTimestamp(a.createdAt);
      const bTime = getTimestamp(b.createdAt);
      return bTime - aTime;
    });
  }
  return docs;
}

export async function createOpportunity(
  data: Omit<Opportunity, "id" | "createdAt">,
): Promise<Opportunity> {
  const ref = await adminDb.collection("opportunities").add({
    ...data,
    createdAt: FieldValue.serverTimestamp(),
  });
  return { id: ref.id, ...data, createdAt: new Date() };
}

export async function updateOpportunity(
  id: string,
  data: Partial<Omit<Opportunity, "id" | "createdAt">>,
): Promise<void> {
  await adminDb.collection("opportunities").doc(id).update(data);
}

export async function deleteOpportunity(id: string): Promise<void> {
  await adminDb.collection("opportunities").doc(id).delete();
}

export async function getMatchedOpportunities(
  tags: string[],
  seekingTypes?: string[],
): Promise<Opportunity[]> {
  const snap = await adminDb
    .collection("opportunities")
    .where("active", "==", true)
    .orderBy("createdAt", "desc")
    .limit(50)
    .get();
  const docs = snap.docs
    .map((d) => ({ id: d.id, ...d.data() }) as Opportunity)
    .filter((o) => !o.status || o.status === "approved");
  if (tags.length === 0) {
    return docs;
  }
  docs.sort((a, b) => {
    const scoreA = scoreOpportunity(a, tags, seekingTypes);
    const scoreB = scoreOpportunity(b, tags, seekingTypes);
    if (scoreB !== scoreA) {
      return scoreB - scoreA;
    }
    return getTimestamp(b.createdAt) - getTimestamp(a.createdAt);
  });
  return docs;
}
