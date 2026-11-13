import "server-only";

import type { Firestore } from "firebase-admin/firestore";

import {
  NO_BACKGROUND,
  backgroundSchema,
  type Background,
  type BackgroundInput,
} from "./contracts";
import { parseBackground } from "./parse";

import { adminDb } from "@/services/firebaseAdmin";

// builders/{uid}/record/background   the lines a person kept about their past work

const backgroundDoc = (uid: string, db: Firestore) =>
  db.collection("builders").doc(uid).collection("record").doc("background");

export async function readBackground(
  uid: string,
  db: Firestore = adminDb,
): Promise<Background> {
  const parsed = backgroundSchema.safeParse(
    (await backgroundDoc(uid, db).get()).data(),
  );
  return parsed.success ? parsed.data : NO_BACKGROUND;
}

/**
 * Saying it again replaces it: only the lines in the new text are kept. Turning
 * the public page on or off leaves the lines as they are.
 */
export async function saveBackground(
  uid: string,
  input: BackgroundInput,
  options: { db?: Firestore; now?: Date } = {},
): Promise<Background> {
  const db = options.db ?? adminDb;
  const before = await readBackground(uid, db);
  const background: Background = {
    ...(input.text === undefined
      ? before
      : parseBackground(input.text, options.now ?? new Date())),
    shown: input.shown ?? before.shown,
  };
  await backgroundDoc(uid, db).set(background);
  return background;
}
