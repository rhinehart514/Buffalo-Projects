import "server-only";

import { randomBytes } from "node:crypto";

import type {
  DocumentData,
  Firestore,
  Timestamp,
} from "firebase-admin/firestore";

import { DOOR_LINK_LIFETIME_MS, type DoorIntent } from "./contracts";

export const DOOR_REQUESTS_COLLECTION = "emailDoorRequests";

export interface DoorRequest {
  id: string;
  email: string;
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
}

function toRequest(id: string, data: DocumentData): DoorRequest {
  return {
    id,
    email: String(data["email"]),
    intent: data["intent"] as DoorIntent,
    returnTo: String(data["returnTo"]),
    createdAt: (data["createdAt"] as Timestamp).toDate(),
    expiresAt: (data["expiresAt"] as Timestamp).toDate(),
    consumedByUid: (data["consumedByUid"] as string | null) ?? null,
  };
}

export function firestoreDoorStore(db: Firestore): DoorStore {
  const collection = () => db.collection(DOOR_REQUESTS_COLLECTION);
  return {
    async create(input, now) {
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
        if (request.email !== email) {
          return { kind: "gone" };
        }
        if (request.consumedByUid) {
          return request.consumedByUid === uid
            ? { kind: "again", request }
            : { kind: "gone" };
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
  };
}
