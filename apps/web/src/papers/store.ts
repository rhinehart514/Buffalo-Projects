import "server-only";

import type { Firestore } from "firebase-admin/firestore";

import {
  NO_PAPERS,
  papersSchema,
  type Papers,
  type PapersInput,
} from "./contracts";

import { adminDb } from "@/services/firebaseAdmin";

// builders/{uid}/record/papers   which papers the person says they hold

const papersDoc = (uid: string, db: Firestore) =>
  db.collection("builders").doc(uid).collection("record").doc("papers");

export async function readPapers(
  uid: string,
  db: Firestore = adminDb,
): Promise<Papers> {
  const parsed = papersSchema.safeParse(
    (await papersDoc(uid, db).get()).data(),
  );
  return parsed.success ? parsed.data : NO_PAPERS;
}

/**
 * Replace what the person holds. A paper they already held keeps the date
 * they first said so, unless its end date changed.
 */
export async function savePapers(
  uid: string,
  input: PapersInput,
  options: { db?: Firestore; now?: Date } = {},
): Promise<Papers> {
  const db = options.db ?? adminDb;
  const now = (options.now ?? new Date()).toISOString();
  const before = new Map(
    (await readPapers(uid, db)).papers.map((paper) => [paper.kind, paper]),
  );
  const papers: Papers = {
    papers: input.held.map((held) => {
      const previous = before.get(held.kind);
      return {
        kind: held.kind,
        goodUntil: held.goodUntil,
        saidAt:
          previous && previous.goodUntil === held.goodUntil
            ? previous.saidAt
            : now,
      };
    }),
  };
  await papersDoc(uid, db).set(papers);
  return papers;
}
