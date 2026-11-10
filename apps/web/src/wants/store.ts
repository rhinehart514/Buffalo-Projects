import "server-only";

import type { Firestore } from "firebase-admin/firestore";

import {
  NO_WANTS,
  wantsSchema,
  type Wants,
  type WantsInput,
} from "./contracts";

import { adminDb } from "@/services/firebaseAdmin";

// builders/{uid}/record/wants   what the person is after and on what terms

const wantsDoc = (uid: string, db: Firestore) =>
  db.collection("builders").doc(uid).collection("record").doc("wants");

export async function readWants(
  uid: string,
  db: Firestore = adminDb,
): Promise<Wants> {
  const parsed = wantsSchema.safeParse((await wantsDoc(uid, db).get()).data());
  return parsed.success ? parsed.data : NO_WANTS;
}

/** Saving is saying it again: the date moves to now. */
export async function saveWants(
  uid: string,
  input: WantsInput,
  options: { db?: Firestore; now?: Date } = {},
): Promise<Wants> {
  const wants: Wants = {
    ...input,
    saidAt: (options.now ?? new Date()).toISOString(),
  };
  await wantsDoc(uid, options.db ?? adminDb).set(wants);
  return wants;
}
