import "server-only";

import { randomBytes } from "node:crypto";

import type {
  DocumentData,
  Firestore,
  Timestamp,
} from "firebase-admin/firestore";
import { z } from "zod";

import { DOOR_LINK_LIFETIME_MS, type DoorIntent } from "./contracts";

export const DOOR_REQUESTS_COLLECTION = "emailDoorRequests";

/**
 * A sign-in request lives an hour (`expiresAt`). Once its link is used, the
 * address and the intent's answers are taken off at once; what is left (who
 * used it and where it returns) only lets a reload land in the same place.
 * Expired requests are deleted as new ones are made, and an account's go with
 * it (`deleteDoorRequestsOf`).
 */
export interface DoorRequest {
  id: string;
  /** Null once the link has been used. */
  email: string | null;
  intent: DoorIntent;
  returnTo: string;
  createdAt: Date;
  expiresAt: Date;
  /** Set once the link has been completed, by the uid that completed it. */
  consumedByUid: string | null;
}

export type ConsumeOutcome =
  | { kind: "consumed"; request: DoorRequest }
  | { kind: "again"; request: DoorRequest }
  | { kind: "gone" };

export interface DoorStore {
  create(
    input: { email: string; intent: DoorIntent; returnTo: string },
    now: Date,
  ): Promise<DoorRequest>;
  get(id: string): Promise<DoorRequest | null>;
  /**
   * Claims a request for `uid` if the address matches and it is live. A second
   * claim by the same person is "again" so a reload never repeats the intent.
   */
  claim(
    id: string,
    email: string,
    uid: string,
    now: Date,
  ): Promise<ConsumeOutcome>;
  /** The intent failed: reopen the request so the same link can be tried again. */
  release(id: string, uid: string): Promise<void>;
  /** The intent finished: the address and the answers it carried go now. */
  finish(id: string, uid: string): Promise<void>;
}

/** How many expired requests one new request clears away. */
const SWEEP_LIMIT = 100;

/** Firestore hands back a Timestamp; a Date is what was written. */
function toDate(value: Timestamp | Date): Date {
  return value instanceof Date ? value : value.toDate();
}

/** A used link stores no address. */
const storedEmailSchema = z.string().nullable().catch(null);

function toRequest(id: string, data: DocumentData): DoorRequest {
  return {
    id,
    email: storedEmailSchema.parse(data["email"]),
    intent: data["intent"] as DoorIntent,
    returnTo: String(data["returnTo"]),
    createdAt: toDate(data["createdAt"] as Timestamp | Date),
    expiresAt: toDate(data["expiresAt"] as Timestamp | Date),
    consumedByUid: (data["consumedByUid"] as string | null) ?? null,
  };
}

/** Delete requests whose hour is over. Best effort: it never blocks a sign-in. */
async function sweepExpired(db: Firestore, now: Date): Promise<void> {
  try {
    const expired = await db
      .collection(DOOR_REQUESTS_COLLECTION)
      .where("expiresAt", "<=", now)
      .limit(SWEEP_LIMIT)
      .get();
    if (expired.docs.length === 0) {
      return;
    }
    const batch = db.batch();
    for (const document of expired.docs) {
      batch.delete(document.ref);
    }
    await batch.commit();
  } catch {
    // The next request sweeps again.
  }
}

/**
 * Account deletion: every request sent to the address or used by the
 * account goes. Returns how many were deleted.
 */
export async function deleteDoorRequestsOf(
  db: Firestore,
  email: string | null,
  uid: string,
): Promise<number> {
  const collection = db.collection(DOOR_REQUESTS_COLLECTION);
  const addresses = email
    ? [...new Set([email, email.trim().toLowerCase()])]
    : [];
  const snapshots = await Promise.all([
    collection.where("consumedByUid", "==", uid).get(),
    ...addresses.map((address) =>
      collection.where("email", "==", address).get(),
    ),
  ]);
  const refs = new Map(
    snapshots.flatMap((snapshot) =>
      snapshot.docs.map((document) => [document.ref.path, document.ref]),
    ),
  );
  const all = [...refs.values()];
  for (let start = 0; start < all.length; start += 400) {
    const batch = db.batch();
    for (const ref of all.slice(start, start + 400)) {
      batch.delete(ref);
    }
    await batch.commit();
  }
  return all.length;
}

export function firestoreDoorStore(db: Firestore): DoorStore {
  const collection = () => db.collection(DOOR_REQUESTS_COLLECTION);
  return {
    async create(input, now) {
      await sweepExpired(db, now);
      const id = randomBytes(18).toString("base64url");
      const expiresAt = new Date(now.getTime() + DOOR_LINK_LIFETIME_MS);
      await collection()
        .doc(id)
        .create({
          email: input.email,
          intent: {
            kind: input.intent.kind,
            payload: input.intent.payload ?? null,
          },
          returnTo: input.returnTo,
          createdAt: now,
          expiresAt,
          consumedByUid: null,
        });
      return {
        id,
        email: input.email,
        intent: input.intent,
        returnTo: input.returnTo,
        createdAt: now,
        expiresAt,
        consumedByUid: null,
      };
    },
    async get(id) {
      const snapshot = await collection().doc(id).get();
      return snapshot.exists ? toRequest(id, snapshot.data() ?? {}) : null;
    },
    async claim(id, email, uid, now) {
      const ref = collection().doc(id);
      return db.runTransaction(async (transaction): Promise<ConsumeOutcome> => {
        const snapshot = await transaction.get(ref);
        if (!snapshot.exists) {
          return { kind: "gone" };
        }
        const request = toRequest(id, snapshot.data() ?? {});
        if (request.consumedByUid) {
          // A used link no longer holds the address; who used it decides.
          return request.consumedByUid === uid
            ? { kind: "again", request }
            : { kind: "gone" };
        }
        if (request.email !== email) {
          return { kind: "gone" };
        }
        if (request.expiresAt.getTime() <= now.getTime()) {
          return { kind: "gone" };
        }
        transaction.update(ref, { consumedByUid: uid, consumedAt: now });
        return { kind: "consumed", request };
      });
    },
    async release(id, uid) {
      // Handler failed: let the same person try the link again.
      await collection()
        .doc(id)
        .update({ consumedByUid: null, consumedAt: null, releasedFor: uid });
    },
    async finish(id, uid) {
      const ref = collection().doc(id);
      await db.runTransaction(async (transaction) => {
        const snapshot = await transaction.get(ref);
        if (snapshot.data()?.["consumedByUid"] !== uid) {
          return;
        }
        transaction.update(ref, { email: null, "intent.payload": null });
      });
    },
  };
}
