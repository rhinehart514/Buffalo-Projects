import type { Firestore } from "firebase-admin/firestore";

import {
  feedbackNoteSchema,
  type FeedbackInput,
  type FeedbackNote,
} from "./feedback";

/** Where notes live: one document each, written only by the server. */
export const FEEDBACK_COLLECTION = "feedbackNotes";
const LIMIT = 20;

/** The person's own notes, newest first, each with its reply when there is one. */
export async function listFeedback(
  db: Firestore,
  uid: string,
): Promise<FeedbackNote[]> {
  const snapshot = await db
    .collection(FEEDBACK_COLLECTION)
    .where("uid", "==", uid)
    .get();
  return snapshot.docs
    .map((doc) => {
      const parsed = feedbackNoteSchema.safeParse({
        reply: null,
        ...doc.data(),
        id: doc.id,
      });
      return parsed.success ? parsed.data : null;
    })
    .filter((note): note is FeedbackNote => note !== null)
    .sort((a, b) => b.sentAt.localeCompare(a.sentAt))
    .slice(0, LIMIT);
}

export async function sendFeedback(
  db: Firestore,
  uid: string,
  input: FeedbackInput,
  now: Date,
): Promise<FeedbackNote> {
  const sentAt = now.toISOString();
  const ref = await db.collection(FEEDBACK_COLLECTION).add({
    uid,
    kind: input.kind,
    text: input.text,
    sentAt,
    reply: null,
  });
  return {
    id: ref.id,
    kind: input.kind,
    text: input.text,
    sentAt,
    reply: null,
  };
}
