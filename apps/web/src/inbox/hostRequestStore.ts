import "server-only";

import type { Firestore } from "firebase-admin/firestore";

import { InboxMessageSchema, type InboxMessage } from "./contracts";
import {
  approvedPersonHost,
  hostMessageId,
  hostRequestState,
  type HostRequestState,
} from "./hostRequests";
import { createInboxStore, INBOX_MESSAGES_COLLECTION } from "./store";

import { adminDb } from "@/services/firebaseAdmin";

export interface HostRequestStore {
  /** Puts the request in the review queue; false when it already exists. */
  submit: (message: InboxMessage) => Promise<boolean>;
  /** The requests this person made, newest first. */
  mine: (uid: string) => Promise<HostRequestState[]>;
  /** The approved person who hosts this event, with its lineup terms. */
  personHost: (
    eventId: string,
  ) => Promise<ReturnType<typeof approvedPersonHost>>;
}

export function createHostRequestStore(
  db: Firestore = adminDb,
): HostRequestStore {
  const inbox = createInboxStore(db);
  const messages = () => db.collection(INBOX_MESSAGES_COLLECTION);
  return {
    submit: (message) => inbox.create(message),
    mine: async (uid) => {
      const snapshot = await messages().where("route.uid", "==", uid).get();
      return snapshot.docs
        .flatMap((doc) => {
          const parsed = InboxMessageSchema.safeParse(doc.data());
          return parsed.success ? [parsed.data] : [];
        })
        .sort((a, b) => b.receivedAt.localeCompare(a.receivedAt))
        .flatMap((message) => {
          const state = hostRequestState(message);
          return state ? [state] : [];
        });
    },
    personHost: async (eventId) => {
      if (!eventId.startsWith("hosted-")) {
        return null;
      }
      const snapshot = await messages().doc(hostMessageId(eventId)).get();
      const parsed = InboxMessageSchema.safeParse(snapshot.data());
      return approvedPersonHost(parsed.success ? parsed.data : null, eventId);
    },
  };
}

/** The approved person who hosts this event, read from production storage. */
export function personHostOf(
  eventId: string,
): ReturnType<HostRequestStore["personHost"]> {
  return createHostRequestStore().personHost(eventId);
}
