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

const TERM_FIELDS = ["rate", "availability", "location", "notFor"] as const;

function saysTheSame(a: WantsInput, b: WantsInput): boolean {
  return (
    a.wants.join() === b.wants.join() &&
    TERM_FIELDS.every(
      (field) => (a.terms[field] ?? "") === (b.terms[field] ?? ""),
    )
  );
}

/**
 * Saving is saying it again: the date moves to now. Only showing or hiding it
 * on the public page leaves the date where it was, because nothing new was said.
 */
export async function saveWants(
  uid: string,
  input: WantsInput,
  options: { db?: Firestore; now?: Date } = {},
): Promise<Wants> {
  const db = options.db ?? adminDb;
  const before = await readWants(uid, db);
  const said = before.saidAt === null || !saysTheSame(input, before);
  const wants: Wants = {
    wants: input.wants,
    terms: input.terms,
    shown: input.shown ?? before.shown,
    saidAt: said ? (options.now ?? new Date()).toISOString() : before.saidAt,
  };
  await wantsDoc(uid, db).set(wants);
  return wants;
}
