/**
 * Journal entries and context notes for workspaces.
 */

import {
  doc,
  updateDoc,
  serverTimestamp,
  arrayUnion,
} from "firebase/firestore";
import { nanoid } from "nanoid";

import type { JournalEntry, ContextNote } from "../../types";

import { logger, db, auth } from "./_helpers";

export async function addJournalEntry(
  workspaceCode: string,
  entry: Omit<JournalEntry, "id" | "timestamp">,
): Promise<JournalEntry> {
  const authInstance = auth;
  const firestore = db;

  if (!authInstance || !authInstance.currentUser) {
    throw new Error("User must be authenticated");
  }

  if (!firestore) {
    throw new Error("Firebase Firestore is not initialized");
  }

  try {
    const journalEntry: JournalEntry = {
      id: nanoid(),
      timestamp: new Date().toISOString(),
      ...entry,
    };

    await updateDoc(doc(firestore, "workspaces", workspaceCode), {
      journal: arrayUnion(journalEntry),
      lastModified: serverTimestamp(),
    });

    return journalEntry;
  } catch (error) {
    logger.error("Error adding journal entry:", error);
    throw error;
  }
}

export async function addContextNote(
  workspaceCode: string,
  note: Omit<ContextNote, "id" | "createdAt">,
): Promise<ContextNote> {
  const authInstance = auth;
  const firestore = db;

  if (!authInstance || !authInstance.currentUser) {
    throw new Error("User must be authenticated");
  }

  if (!firestore) {
    throw new Error("Firebase Firestore is not initialized");
  }

  try {
    const contextNote: ContextNote = {
      id: nanoid(),
      createdAt: new Date().toISOString(),
      ...note,
    };

    await updateDoc(doc(firestore, "workspaces", workspaceCode), {
      contextNotes: arrayUnion(contextNote),
      lastModified: serverTimestamp(),
    });

    return contextNote;
  } catch (error) {
    logger.error("Error adding context note:", error);
    throw error;
  }
}
