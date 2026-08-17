// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BUFFALO PROJECTS — VOUCH SERVICE
// Firestore CRUD for vouches collection
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { FieldValue } from "firebase-admin/firestore";

import { recordDiscoveryEvent } from "@/services/discoveryAnalyticsService";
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

  // Day-One funnel: vouch requested. recordDiscoveryEvent never throws, so the
  // await can't break the request path; it just guarantees the event is flushed
  // before the serverless function returns (a floating promise can be dropped).
  await recordDiscoveryEvent("vouch_requested", {
    builderId,
    vouchId: ref.id,
    ...(projectId ? { projectId } : {}),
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
): Promise<
  { ok: true } | { ok: false; reason: "already_redeemed" | "invalid_token" }
> {
  const vouchRef = adminDb.collection("vouches").doc(vouchId);
  const tokenRef = adminDb.collection("vouchTokens").doc(token);

  return adminDb.runTransaction(async (txn) => {
    const [vouchSnap, tokenSnap] = await txn.getAll(vouchRef, tokenRef);

    if (!vouchSnap || !tokenSnap || !vouchSnap.exists || !tokenSnap.exists) {
      return { ok: false, reason: "invalid_token" as const };
    }

    const tokenData = (tokenSnap.data() ?? {}) as Record<string, unknown>;
    const linkedVouchId = tokenData["vouchId"];
    const expiresAt = tokenData["expiresAt"] as
      | Date
      | { toDate?: () => Date }
      | undefined;
    const expiresAtDate =
      expiresAt instanceof Date ? expiresAt : expiresAt?.toDate?.();
    const invalidToken =
      linkedVouchId !== vouchId ||
      Boolean(tokenData["revokedAt"]) ||
      Boolean(expiresAtDate && expiresAtDate.getTime() <= Date.now());
    if (invalidToken) {
      return { ok: false, reason: "invalid_token" as const };
    }

    const alreadyCompleted = Boolean(vouchSnap.data()?.["completedAt"]);
    const alreadyRedeemed =
      tokenData["redeemed"] === true || Boolean(tokenData["redeemedVouchId"]);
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
    txn.update(tokenRef, {
      redeemed: true,
      redeemedAt: FieldValue.serverTimestamp(),
      redeemedVouchId: vouchId,
    });
    return { ok: true as const };
  });
}

/**
 * `visible` is an admin moderation flag stored on vouch documents. Missing is
 * intentionally public for legacy records; only an explicit false hides a
 * completed vouch from public readers.
 */
export function isPublicVouch(vouch: Vouch): boolean {
  const stored = vouch as Vouch & { visible?: boolean };
  return stored.visible !== false;
}

export async function getVouchesForBuilder(
  builderId: string,
  options?: { includeHidden?: boolean },
): Promise<Vouch[]> {
  const snap = await adminDb
    .collection("vouches")
    .where("builderId", "==", builderId)
    .where("completedAt", "!=", null)
    .orderBy("completedAt", "desc")
    .get();
  const vouches = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Vouch);
  return options?.includeHidden ? vouches : vouches.filter(isPublicVouch);
}

// ── Owner-facing list (pending + completed) ─────────────────────────

/** Owner-facing view of one vouch, with a derived status the UI can switch on. */
export interface BuilderVouchSummary {
  id: string;
  /** Optional project this vouch was requested for. */
  projectId: string | null;
  /** "pending" = requested, not yet filled in. "completed" = redeemed. */
  status: "pending" | "completed";
  /** When the vouch was requested. ISO string, or null if the field is missing. */
  requestedAt: string | null;
  /** When the voucher submitted. ISO string; null while pending. */
  completedAt: string | null;
  /** The note the builder attached when requesting (what work to vouch for). */
  note: string | null;
  /** Voucher details — present only once completed. */
  authorName: string | null;
  authorRole: string | null;
  relationship: string | null;
  contribution: string | null;
  outcome: string | null;
  text: string | null;
}

/**
 * Coerce a Firestore timestamp / Date / string into an ISO string, tolerating
 * the missing, null, and already-serialized shapes that show up on sparse data.
 */
function toIso(value: unknown): string | null {
  if (!value) {
    return null;
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (typeof value === "object" && "toDate" in value) {
    const toDate = (value as { toDate?: () => Date }).toDate;
    if (typeof toDate === "function") {
      try {
        return toDate.call(value).toISOString();
      } catch {
        return null;
      }
    }
  }
  if (typeof value === "string" || typeof value === "number") {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
  }
  return null;
}

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0 ? value : null;
}

/**
 * List every vouch a builder has requested — pending and completed — for the
 * owner's own management surface. Joins the request note from the matching
 * `vouchTokens` doc when present.
 *
 * Resilient by contract: this repo has a known class of route-handler 500s when
 * a Firestore read hits sparse/missing data (e.g. a missing composite index, or
 * a builder with zero vouches). Any failure here returns `[]` rather than
 * throwing, so the owner surface degrades to an honest empty state instead of a
 * hard 500.
 */
export async function listVouchesForBuilder(
  builderId: string,
): Promise<BuilderVouchSummary[]> {
  try {
    // No orderBy: avoids a composite-index requirement on (builderId, *) and
    // sidesteps the FAILED_PRECONDITION → 500 class. We sort in memory below.
    const snap = await adminDb
      .collection("vouches")
      .where("builderId", "==", builderId)
      .get();

    if (snap.empty) {
      return [];
    }

    // Pull the request notes from vouchTokens in one query, keyed by vouchId.
    const noteByVouchId = new Map<string, string>();
    try {
      const tokenSnap = await adminDb
        .collection("vouchTokens")
        .where("builderId", "==", builderId)
        .get();
      for (const t of tokenSnap.docs) {
        const data = t.data() as Record<string, unknown>;
        const vouchId = asString(data["vouchId"]);
        const note = asString(data["note"]);
        if (vouchId && note) {
          noteByVouchId.set(vouchId, note);
        }
      }
    } catch {
      // Notes are a nicety; never let a token-read failure drop the list.
    }

    const summaries: BuilderVouchSummary[] = snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      const completedAt = toIso(data["completedAt"]);
      return {
        id: d.id,
        projectId: asString(data["projectId"]),
        status: completedAt ? "completed" : "pending",
        requestedAt: toIso(data["createdAt"]),
        completedAt,
        note: noteByVouchId.get(d.id) ?? null,
        authorName: asString(data["authorName"]),
        authorRole: asString(data["authorRole"]),
        relationship: asString(data["relationship"]),
        contribution: asString(data["contribution"]),
        outcome: asString(data["outcome"]),
        text: asString(data["text"]),
      };
    });

    // Completed first (newest completion), then pending (newest request).
    return summaries.sort((a, b) => {
      if (a.status !== b.status) {
        return a.status === "completed" ? -1 : 1;
      }
      const aKey = a.completedAt ?? a.requestedAt ?? "";
      const bKey = b.completedAt ?? b.requestedAt ?? "";
      return bKey.localeCompare(aKey);
    });
  } catch {
    // Sparse-data / missing-index resilience: empty list, never a 500.
    return [];
  }
}
