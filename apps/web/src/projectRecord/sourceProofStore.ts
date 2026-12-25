import type { RecordSource, SourceKind } from "@buffalo/schema";
import type { Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import { RECORD_COLLECTIONS } from "./collectionsStore";
import { OUTSIDE_KINDS, sha256, sourceKey, type ActorGrant } from "./core";

/*
 * Whose an address is: which sources wait on proof, what shows a repository
 * is someone's, and who holds an address now.
 */

/**
 * Whether attaching this source asks for proof first: an outside service's
 * page (a channel, package, store, events page or campaign) at an address.
 * Pasting one proves nothing about who runs it, so it holds its address only
 * once its own page shows the code (`confirmSource`).
 */
export function needsProof(kind: SourceKind, ref: string): boolean {
  return OUTSIDE_KINDS.includes(kind) && /^https?:\/\//u.test(ref.trim());
}

const GITHUB_REPO_KEY = "repo:github.com/";

/** The GitHub account a repository sits under, from its key; null for anything that isn't one. */
export function githubOwnerOf(key: string): string | null {
  return key.startsWith(GITHUB_REPO_KEY)
    ? (key.slice(GITHUB_REPO_KEY.length).split("/")[0] ?? null)
    : null;
}

/**
 * Whether this person signed in with the GitHub account a repository sits
 * under: the one way a repository is theirs without a code. The login is the
 * one GitHub gave at sign-in (`users/{uid}.githubLogin`), never a profile
 * field a person types.
 */
async function signedInAsOwner(
  db: Firestore,
  uid: string,
  owner: string,
): Promise<boolean> {
  return (await githubLoginOf(db, uid)) === owner;
}

/**
 * The GitHub account a person signed in with, lowercased, or null when they
 * never signed in with GitHub.
 */
async function githubLoginOf(
  db: Firestore,
  uid: string,
): Promise<string | null> {
  const login = z
    .string()
    .min(1)
    .safeParse(
      (await db.collection("users").doc(uid).get()).get("githubLogin"),
    );
  return login.success ? login.data.toLowerCase() : null;
}

/**
 * Whether a source of this kind can sit on a project holding no address: an
 * outside service's page, or a GitHub repository. Naming a public
 * repository proves nothing about whose it is either, so it holds its address
 * only for the account it sits under or once its description shows the code.
 * Unlike a page, it is read while it waits (`unread` in core.ts).
 */
export function mayWait(kind: SourceKind, ref: string): boolean {
  return (
    needsProof(kind, ref) ||
    (kind === "repo" && githubOwnerOf(sourceKey(kind, ref)) !== null)
  );
}

/**
 * Where a repository that holds no address yet says which project reads it,
 * so the nightly read still finds that project (`listReadableProjectIds`
 * lists by this collection). One per project and repository, beside the one
 * document per address that says who holds it; gone once the repository is
 * confirmed, taken off or detached, or its project is deleted.
 */
export function waitingRepoRef(db: Firestore, key: string, projectId: string) {
  return db
    .collection(RECORD_COLLECTIONS.sourceKeys)
    .doc(sha256(`${key}\n${projectId}`));
}

/** Whether attaching this source, by this person, waits on proof. */
export async function waitsOnProof(
  db: Firestore,
  grant: ActorGrant,
  kind: SourceKind,
  ref: string,
): Promise<boolean> {
  if (needsProof(kind, ref)) {
    return true;
  }
  const owner = kind === "repo" ? githubOwnerOf(sourceKey(kind, ref)) : null;
  return (
    owner !== null && !(await signedInAsOwner(db, grant.principalId, owner))
  );
}

/**
 * Which of these unconfirmed sources another project has since confirmed:
 * they hold nothing here any more, and their project says so. They may be
 * several projects' own, so it answers with the sources: one address has the
 * same source id on every project it waits on.
 */
export async function takenElsewhere<
  S extends Pick<RecordSource, "key" | "projectId" | "proof">,
>(db: Firestore, sources: readonly S[]): Promise<Set<S>> {
  const waiting = sources.filter((source) => source.proof);
  if (waiting.length === 0) {
    return new Set();
  }
  const snaps = await db.getAll(
    ...waiting.map((source) =>
      db.collection(RECORD_COLLECTIONS.sourceKeys).doc(sha256(source.key)),
    ),
  );
  return new Set(
    waiting.filter((source, index) => {
      const snap = snaps[index];
      return snap?.exists && snap.get("projectId") !== source.projectId;
    }),
  );
}

/** A short code for a project to show on a page it says it runs: bp- and six letters or digits. */
export function proofCodeFrom(bytes: Uint8Array): string {
  const alphabet = "abcdefghijkmnpqrstuvwxyz23456789";
  return `bp-${Array.from(bytes.slice(0, 6), (b) => alphabet[b % alphabet.length]).join("")}`;
}
