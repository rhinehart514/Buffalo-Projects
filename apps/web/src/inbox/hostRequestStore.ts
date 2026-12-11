import "server-only";

import type { Firestore } from "firebase-admin/firestore";

import { InboxMessageSchema, type InboxMessage } from "./contracts";
import { hostRequestState, type HostRequestState } from "./hostRequests";
import { createInboxStore, INBOX_MESSAGES_COLLECTION } from "./store";

import { adminDb } from "@/services/firebaseAdmin";

export interface HostRequestStore {
  /** Puts the request in the review queue; false when it already exists. */
  submit: (message: InboxMessage) => Promise<boolean>;
  /** The requests this person made, newest first. */
  mine: (uid: string) => Promise<HostRequestState[]>;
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
  };
}
