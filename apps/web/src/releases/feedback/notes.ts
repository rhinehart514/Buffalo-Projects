"use client";

import { useEffect } from "react";
import { create } from "zustand";

import { fetchFeedback, postFeedback } from "./client";
import type { FeedbackKind, FeedbackNote } from "./feedback";

/** The signed-in person's notes, newest first; null until they are read. */
export const useFeedbackNotes = create<{ notes: FeedbackNote[] | null }>()(
  () => ({ notes: null }),
);

/**
 * Reads this person's notes once they are signed in. Notes are one account's:
 * they clear when the account changes, and an answer that arrives for an
 * account no longer signed in is dropped.
 */
export function useLoadFeedbackNotes(uid: string | null) {
  useEffect(() => {
    useFeedbackNotes.setState({ notes: null });
    if (!uid) {
      return;
    }
    let current = true;
    fetchFeedback().then(
      (notes) => current && useFeedbackNotes.setState({ notes }),
      () => current && useFeedbackNotes.setState({ notes: [] }),
    );
    return () => {
      current = false;
    };
  }, [uid]);
}

/** Sends a note and puts it first in the list. */
export async function sendFeedbackNote(
  kind: FeedbackKind,
  text: string,
): Promise<FeedbackNote> {
  const note = await postFeedback({ kind, text });
  useFeedbackNotes.setState(({ notes }) => ({
    notes: [note, ...(notes ?? [])],
  }));
  return note;
}
