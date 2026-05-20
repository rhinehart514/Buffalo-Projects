// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// FOLLOWS — Firestore CRUD on top-level `follows/{followerUid_builderUid}`.
// Mentor follows a builder; fan-out happens on milestone publish.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import type { firestore } from "firebase-admin";
import { FieldValue } from "firebase-admin/firestore";

import { adminDb } from "@/services/firebaseAdmin";
import { dispatchNotification } from "@/services/notifications/dispatcher";
import { type Follow, followId } from "@/types/follow";
import { logger } from "@/utils/logger";

const COLLECTION = "follows";

function ref() {
  return adminDb.collection(COLLECTION);
}

function toIso(value: unknown): string | undefined {
  if (!value) {
    return undefined;
  }
  if (typeof value === "string") {
    return value;
  }
  if (typeof (value as { toDate?: () => Date }).toDate === "function") {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  return undefined;
}

function toFollow(doc: firestore.DocumentSnapshot): Follow | null {
  const raw = doc.data();
  if (!raw) {
    return null;
  }
  return {
    id: doc.id,
    followerUid: String(raw["followerUid"] ?? ""),
    followerHandle: raw["followerHandle"]
      ? String(raw["followerHandle"])
      : undefined,
    followerName: raw["followerName"] ? String(raw["followerName"]) : undefined,
    builderUid: String(raw["builderUid"] ?? ""),
    builderHandle: String(raw["builderHandle"] ?? ""),
    createdAt: toIso(raw["createdAt"]) ?? new Date().toISOString(),
  };
}

// ── Create (idempotent) ─────────────────────────────────────────────

export async function createFollow(input: {
  followerUid: string;
  followerHandle?: string | null;
  followerName?: string | null;
  builderUid: string;
  builderHandle: string;
}): Promise<{ follow: Follow; created: boolean }> {
  if (input.followerUid === input.builderUid) {
    throw new Error("Cannot follow yourself");
  }
  const id = followId(input.followerUid, input.builderUid);
  const docRef = ref().doc(id);
  const existing = await docRef.get();
  if (existing.exists) {
    const follow = toFollow(existing);
    if (!follow) {
      throw new Error("Failed to read existing follow");
    }
    return { follow, created: false };
  }
  const payload: Record<string, unknown> = {
    followerUid: input.followerUid,
    builderUid: input.builderUid,
    builderHandle: input.builderHandle,
    createdAt: FieldValue.serverTimestamp(),
  };
  if (input.followerHandle) {
    payload["followerHandle"] = input.followerHandle;
  }
  if (input.followerName) {
    payload["followerName"] = input.followerName;
  }
  await docRef.set(payload);
  const snap = await docRef.get();
  const follow = toFollow(snap);
  if (!follow) {
    throw new Error("Failed to load created follow");
  }
  return { follow, created: true };
}

// ── Delete ──────────────────────────────────────────────────────────

export async function deleteFollow(
  followerUid: string,
  builderUid: string,
): Promise<boolean> {
  const id = followId(followerUid, builderUid);
  const docRef = ref().doc(id);
  const existing = await docRef.get();
  if (!existing.exists) {
    return false;
  }
  await docRef.delete();
  return true;
}

// ── Read ────────────────────────────────────────────────────────────

export async function getFollow(
  followerUid: string,
  builderUid: string,
): Promise<Follow | null> {
  const id = followId(followerUid, builderUid);
  const snap = await ref().doc(id).get();
  if (!snap.exists) {
    return null;
  }
  return toFollow(snap);
}

export async function isFollowing(
  followerUid: string,
  builderUid: string,
): Promise<boolean> {
  return (await getFollow(followerUid, builderUid)) !== null;
}

export async function listFollowers(
  builderUid: string,
  limit = 500,
): Promise<Follow[]> {
  const snap = await ref()
    .where("builderUid", "==", builderUid)
    .limit(Math.max(1, Math.min(limit, 2000)))
    .get();
  return snap.docs.map(toFollow).filter((f): f is Follow => f !== null);
}

export async function listFollowing(
  followerUid: string,
  limit = 200,
): Promise<Follow[]> {
  const snap = await ref()
    .where("followerUid", "==", followerUid)
    .limit(Math.max(1, Math.min(limit, 1000)))
    .get();
  const items = snap.docs.map(toFollow).filter((f): f is Follow => f !== null);
  // Sort client-side: newest first
  items.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  return items;
}

export async function countFollowers(builderUid: string): Promise<number> {
  // Firestore has a count() aggregate — use it for cheap counts.
  try {
    const snap = await ref()
      .where("builderUid", "==", builderUid)
      .count()
      .get();
    return snap.data().count;
  } catch {
    // Fallback if count() not available in this runtime.
    const snap = await ref()
      .where("builderUid", "==", builderUid)
      .limit(1000)
      .get();
    return snap.size;
  }
}

// ── Fan-out: builder shipped a milestone ────────────────────────────

const SITE_URL = "https://buffaloprojects.com";

/**
 * Fire-and-forget fan-out of `follow.builderShipped` to every follower.
 * Never throws; logs and continues. Safe to call from publish paths.
 */
export async function notifyFollowersOfShip(args: {
  builderUid: string;
  builderName: string;
  builderHandle: string;
  shipped: string;
}): Promise<void> {
  try {
    const followers = await listFollowers(args.builderUid, 1000);
    if (followers.length === 0) {
      return;
    }
    const recipientIds = followers
      .map((f) => f.followerUid)
      .filter((uid) => uid && uid !== args.builderUid);
    if (recipientIds.length === 0) {
      return;
    }
    const profileUrl = `${SITE_URL}/b/${args.builderHandle}`;
    const settingsUrl = `${SITE_URL}/app/settings`;
    const shippedTrimmed =
      args.shipped.length > 240
        ? `${args.shipped.slice(0, 237)}…`
        : args.shipped;
    await dispatchNotification({
      template: "follow.builderShipped",
      channel: "email",
      recipients: { type: "builder", ids: recipientIds },
      data: {
        builderName: args.builderName,
        profileUrl,
        settingsUrl,
        shipped: shippedTrimmed,
      },
      triggerSource: { kind: "follow" },
    });
  } catch (err) {
    logger.warn("notifyFollowersOfShip failed", {
      builderUid: args.builderUid,
      err: String(err),
    });
  }
}
