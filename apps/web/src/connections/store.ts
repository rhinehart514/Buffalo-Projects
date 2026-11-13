import "server-only";

import { randomBytes } from "node:crypto";

import {
  connectionViewSchema,
  type ColumnSharing,
  type ConnectionMapping,
  type ConnectionProvider,
  type ConnectionView,
} from "@buffalo/schema";
import { type DocumentData, type Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import { decryptField, encryptField } from "@/lib/tokenEncryption";
import { adminDb } from "@/services/firebaseAdmin";

// builders/{uid}/connections/{id}           one connection; `sealed` is its credential,
//                                           encrypted for this uid and never sent anywhere
// builders/{uid}/connectionSettings/columns which connection columns the owner shared

/** Few enough that "your connections" is a short list a person can hold. */
export const MAX_CONNECTIONS = 6;

const connections = (uid: string, db: Firestore) =>
  db.collection("builders").doc(uid).collection("connections");
const columnsDoc = (uid: string, db: Firestore) =>
  db
    .collection("builders")
    .doc(uid)
    .collection("connectionSettings")
    .doc("columns");

const sealedSchema = z.object({ sealed: z.string().min(1) });
const postedBySchema = z.object({
  postedBy: z
    .object({ kind: z.string().optional(), id: z.string().optional() })
    .optional(),
});
const sharedSchema = z.object({ shared: z.array(z.string()).default([]) });

/** The stored record with the credential left behind. */
function viewOf(
  id: string,
  data: DocumentData | undefined,
): ConnectionView | null {
  const parsed = connectionViewSchema.safeParse({ ...data, id });
  return parsed.success ? parsed.data : null;
}

export async function listConnections(
  uid: string,
  db: Firestore = adminDb,
): Promise<ConnectionView[]> {
  const snapshot = await connections(uid, db).get();
  return snapshot.docs
    .flatMap((doc) => viewOf(doc.id, doc.data()) ?? [])
    .sort((a, b) => a.connectedAt.localeCompare(b.connectedAt));
}

export async function readConnection(
  uid: string,
  id: string,
  db: Firestore = adminDb,
): Promise<ConnectionView | null> {
  const snapshot = await connections(uid, db).doc(id).get();
  return snapshot.exists ? viewOf(snapshot.id, snapshot.data()) : null;
}

/** Keep a new credential. Returns the connection without it. */
export async function createConnection(
  uid: string,
  input: {
    provider: ConnectionProvider;
    label: string;
    secret: string;
    hint: string;
    teamId?: string | undefined;
    mappings?: ConnectionMapping[];
  },
  db: Firestore = adminDb,
  now: Date = new Date(),
): Promise<ConnectionView> {
  const id = randomBytes(8).toString("hex");
  const record = {
    provider: input.provider,
    label: input.label,
    hint: input.hint,
    ...(input.teamId ? { teamId: input.teamId } : null),
    mappings: input.mappings ?? [],
    connectedAt: now.toISOString(),
    lastReadAt: null,
    lastResultCount: 0,
    lastError: null,
    sealed: encryptField(input.secret, uid),
  };
  await connections(uid, db).doc(id).set(record);
  const view = viewOf(id, record);
  if (!view) {
    throw new Error("A connection could not be recorded");
  }
  return view;
}

/** The credential, for a read about to go to the provider. Never returned to a client. */
export async function openCredential(
  uid: string,
  id: string,
  db: Firestore = adminDb,
): Promise<{ view: ConnectionView; secret: string } | null> {
  const snapshot = await connections(uid, db).doc(id).get();
  const view = snapshot.exists ? viewOf(snapshot.id, snapshot.data()) : null;
  const sealed = sealedSchema.safeParse(snapshot.data());
  if (!view || !sealed.success) {
    return null;
  }
  try {
    return { view, secret: decryptField(sealed.data.sealed, uid) };
  } catch {
    // Say which connection, never anything of what was stored.
    console.error("[connections] a stored credential could not be decrypted", {
      uid,
      id,
    });
    return null;
  }
}

export async function updateConnection(
  uid: string,
  id: string,
  patch: { label?: string; mappings?: ConnectionMapping[] },
  db: Firestore = adminDb,
): Promise<ConnectionView | null> {
  const ref = connections(uid, db).doc(id);
  if (!(await ref.get()).exists) {
    return null;
  }
  await ref.set(patch, { merge: true });
  return readConnection(uid, id, db);
}

/** What a read found: when, how many results, and what went wrong if anything. */
export async function recordRead(
  uid: string,
  id: string,
  outcome: { count: number; error: string | null },
  db: Firestore = adminDb,
  now: Date = new Date(),
): Promise<void> {
  const at = now.toISOString();
  await connections(uid, db)
    .doc(id)
    .set(
      {
        lastReadAt: at,
        lastResultCount: outcome.count,
        lastError: outcome.error
          ? { at, message: outcome.error.slice(0, 300) }
          : null,
      },
      { merge: true },
    );
}

/** Forget the credential and every Result this connection posted. */
export async function removeConnection(
  uid: string,
  id: string,
  db: Firestore = adminDb,
): Promise<void> {
  const posted = await db
    .collection("builders")
    .doc(uid)
    .collection("projectChecks")
    .get();
  const batch = db.batch();
  for (const doc of posted.docs) {
    const by = postedBySchema.safeParse(doc.data()).data?.postedBy;
    if (by?.kind === "connection" && by.id === id) {
      batch.delete(doc.ref);
    }
  }
  batch.delete(connections(uid, db).doc(id));
  await batch.commit();
}

/** The connection columns the owner let out to people they send links to. */
export async function readSharedColumns(
  uid: string,
  db: Firestore = adminDb,
): Promise<string[]> {
  const snapshot = await columnsDoc(uid, db).get();
  const parsed = sharedSchema.safeParse(snapshot.data() ?? {});
  return parsed.success ? parsed.data.shared : [];
}

export async function setColumnSharing(
  uid: string,
  key: string,
  sharing: ColumnSharing,
  db: Firestore = adminDb,
): Promise<void> {
  const now = await readSharedColumns(uid, db);
  const next = now.filter((item) => item !== key);
  await columnsDoc(uid, db).set({
    shared: sharing === "link" ? [...next, key] : next,
  });
}

/** Everyone with a connection, for the nightly read. */
export async function buildersWithConnections(
  db: Firestore = adminDb,
): Promise<{ uid: string; id: string }[]> {
  const snapshot = await db.collectionGroup("connections").limit(500).get();
  return snapshot.docs.flatMap((doc) => {
    const uid = doc.ref.parent.parent?.id;
    return uid ? [{ uid, id: doc.id }] : [];
  });
}
