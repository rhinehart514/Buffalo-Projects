import { randomUUID } from "node:crypto";

import {
  FieldValue,
  type DocumentData,
  type DocumentReference,
  type Firestore,
  type SetOptions,
} from "firebase-admin/firestore";

import { child, RECORD_COLLECTIONS } from "./collectionsStore";

/*
 * The one place that writes what a project's readings and state are made of:
 * its events, the latest of each kind, its sources, and the facts each source
 * showed. Every write here
 * replaces the project's mark in the same commit, so anything kept from
 * before it is known to be old. `pnpm lint:workspace` refuses a write to
 * these collections from any other file, and the test database refuses a
 * commit that changes one without the mark.
 */

const EVIDENCE = {
  events: RECORD_COLLECTIONS.events,
  /** The newest event of each check, measure and so on, however old. */
  latest: RECORD_COLLECTIONS.latest,
  sources: RECORD_COLLECTIONS.sources,
  /** Facts a source showed that are words, not numbers or events: language, license, a price. */
  facts: "recordFacts",
} as const;
type EvidenceKind = keyof typeof EVIDENCE;

/** The writes a transaction and a batch share. */
interface Commit {
  create(ref: DocumentReference, data: DocumentData): void;
  set(ref: DocumentReference, data: DocumentData, options?: SetOptions): void;
  update(ref: DocumentReference, data: DocumentData): void;
  delete(ref: DocumentReference): void;
}

/** What each source showed, for reading. */
export function sourceFactsOf(db: Firestore, projectId: string) {
  return child(db, projectId, EVIDENCE.facts, "_").parent;
}

/** Where a project's mark is, beside its cached state. */
export function readingsRef(db: Firestore, projectId: string) {
  return child(db, projectId, RECORD_COLLECTIONS.state, "readings");
}

/** Writes to one project's evidence, inside this transaction or batch. */
export function evidenceWriter(
  commit: Commit,
  db: Firestore,
  projectId: string,
) {
  let marked: "facts" | "all" | null = null;
  const at = (kind: EvidenceKind, id: string) => {
    // Once a commit is enough. Set whole, so what was kept goes with the mark.
    if (kind !== "facts" && marked !== "all") {
      commit.set(readingsRef(db, projectId), { mark: randomUUID() });
      marked = "all";
    }
    // Facts alone change the readings and not the project's state, which goes by `mark`.
    if (kind === "facts" && !marked) {
      commit.set(
        readingsRef(db, projectId),
        {
          facts: randomUUID(),
          own: FieldValue.delete(),
          shown: FieldValue.delete(),
        },
        { merge: true },
      );
      marked = "facts";
    }
    return child(db, projectId, EVIDENCE[kind], id);
  };
  return {
    create: (kind: EvidenceKind, id: string, data: DocumentData) => {
      commit.create(at(kind, id), data);
    },
    set: (kind: EvidenceKind, id: string, data: DocumentData) => {
      commit.set(at(kind, id), data);
    },
    merge: (kind: EvidenceKind, id: string, data: DocumentData) => {
      commit.set(at(kind, id), data, { merge: true });
    },
    update: (kind: EvidenceKind, id: string, data: DocumentData) => {
      commit.update(at(kind, id), data);
    },
    delete: (kind: EvidenceKind, id: string) => {
      commit.delete(at(kind, id));
    },
  };
}
