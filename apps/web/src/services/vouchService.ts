// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BUFFALO PROJECTS — VOUCH SERVICE
// Firestore CRUD for vouches collection
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { FieldValue } from "firebase-admin/firestore";

import { adminDb } from "@/services/firebaseAdmin";
import type { Vouch } from "@/types/domain";

// ── CRUD ────────────────────────────────────────────────────────────

export async function createVouch(
  builderId: string,
  projectId?: string,
): Promise<Vouch> {
  const token = globalThis.crypto.randomUUID();
  const vouch: Omit<Vouch, "id"> = {
    builderId,
    ...(projectId ? { projectId } : {}),
    token,
    authorName: null,
    authorRole: null,
    text: null,
    createdAt: new Date(),
    completedAt: null,
  };

  const ref = await adminDb.collection("vouches").add({
    ...vouch,
    createdAt: FieldValue.serverTimestamp(),
  });

  return { id: ref.id, ...vouch };
}

export async function getVouchByToken(token: string): Promise<Vouch | null> {
  const snap = await adminDb
    .collection("vouches")
    .where("token", "==", token)
    .limit(1)
    .get();
  if (snap.empty) {
    return null;
  }
  const d = snap.docs[0]!;
  return { id: d.id, ...d.data() } as Vouch;
}

export async function completeVouch(
  token: string,
  data: {
    authorName: string;
    authorRole: string;
    text: string;
    relationship?: string;
    contribution?: string;
    outcome?: string;
  },
): Promise<void> {
  const vouch = await getVouchByToken(token);
  if (!vouch) {
    throw new Error("Vouch not found");
  }
  await adminDb
    .collection("vouches")
    .doc(vouch.id)
    .update({
      authorName: data.authorName,
      authorRole: data.authorRole,
      text: data.text,
      ...(data.relationship !== undefined && {
        relationship: data.relationship,
      }),
      ...(data.contribution !== undefined && {
        contribution: data.contribution,
      }),
      ...(data.outcome !== undefined && { outcome: data.outcome }),
      completedAt: FieldValue.serverTimestamp(),
    });
}

/**
 * Atomically redeem a vouch: mark the vouch complete AND the token redeemed in
 * one transaction. Returns `{ ok: false }` if either was already redeemed —
 * which closes the check-then-act race two concurrent submitters could exploit,
 * and guarantees the vouch + token can never end up half-written.
 */
export async function redeemVouch(
  token: string,
  vouchId: string,
  data: {
    authorName: string;
    authorRole: string;
    text: string;
    relationship?: string;
    contribution?: string;
    outcome?: string;
  },
): Promise<{ ok: true } | { ok: false; reason: "already_redeemed" }> {
  const vouchRef = adminDb.collection("vouches").doc(vouchId);
  const tokenRef = adminDb.collection("vouchTokens").doc(token);

  return adminDb.runTransaction(async (txn) => {
    const [vouchSnap, tokenSnap] = await txn.getAll(vouchRef, tokenRef);

    const alreadyCompleted = Boolean(vouchSnap?.data()?.["completedAt"]);
    const alreadyRedeemed = Boolean(tokenSnap?.data()?.["redeemedVouchId"]);
    if (alreadyCompleted || alreadyRedeemed) {
      return { ok: false, reason: "already_redeemed" as const };
    }

    txn.update(vouchRef, {
      authorName: data.authorName,
      authorRole: data.authorRole,
      text: data.text,
      ...(data.relationship !== undefined && {
        relationship: data.relationship,
      }),
      ...(data.contribution !== undefined && {
        contribution: data.contribution,
      }),
      ...(data.outcome !== undefined && { outcome: data.outcome }),
      completedAt: FieldValue.serverTimestamp(),
    });
    txn.set(
      tokenRef,
      {
        redeemed: true,
        redeemedAt: FieldValue.serverTimestamp(),
        redeemedVouchId: vouchId,
      },
      { merge: true },
    );
    return { ok: true as const };
  });
}

export async function getVouchesForBuilder(
  builderId: string,
): Promise<Vouch[]> {
  const snap = await adminDb
    .collection("vouches")
    .where("builderId", "==", builderId)
    .where("completedAt", "!=", null)
    .orderBy("completedAt", "desc")
    .get();
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Vouch);
}
