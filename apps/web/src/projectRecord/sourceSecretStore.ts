import {
  actorSchema,
  sourceConnectorSchema,
  type RecordSource,
  type SourceConnector,
} from "@buffalo/schema";
import type {
  DocumentReference,
  Firestore,
  Transaction,
} from "firebase-admin/firestore";
import { z } from "zod";

import { RECORD_COLLECTIONS } from "./collectionsStore";
import { readerOf } from "./connectors/index";
import { open, seal, sealedSchema, type Sealed } from "./connectors/seal";
import type { ReadCursor, ReadState } from "./connectors/types";
import { type ActorGrant } from "./core";

import { logger } from "@/utils/logger";

/*
 * The sealed keys behind sources Buffalo Projects reads itself, one document
 * per source, beside the read's state. Only this store opens a key, and only
 * for the reader: nothing here returns a key to a caller. Deleted with the
 * source, with the project, with the person who brought it when they leave
 * the project, and with their account. What a service gave us when someone
 * signed in there (Square) is also ended at the service each time.
 */

const stateSchema = z.enum(["reading", "failing", "reconnect", "waiting"]);

const secretSchema = z
  .object({
    sourceId: z.string().min(1),
    projectId: z.string().min(1),
    /** The person whose key it is: who connected it, or whose agent did. */
    holderId: z.string().min(1),
    connectedBy: actorSchema,
    connector: sourceConnectorSchema,
    site: z.string().nullable(),
    /** Empty for a sign-in: nobody ever saw a key to know it by. */
    last4: z.string().max(4),
    sealed: sealedSchema,
    connectedAt: z.string(),
    state: stateSchema,
    reason: z.string().max(300).nullable(),
    lastReadAt: z.string().nullable(),
    lastTriedAt: z.string().nullable(),
    cursor: z.record(z.string(), z.union([z.string(), z.number()])),
  })
  .strict();
type SecretDoc = z.infer<typeof secretSchema>;

/** What anyone outside the reader may know about a connection. Never the key. */
export interface SourceConnection {
  readonly sourceId: string;
  readonly projectId: string;
  readonly connector: SourceConnector;
  readonly site: string | null;
  readonly last4: string;
  readonly state: ReadState;
  readonly reason: string | null;
  readonly lastReadAt: string | null;
  readonly connectedAt: string;
}

function view(doc: SecretDoc): SourceConnection {
  return {
    sourceId: doc.sourceId,
    projectId: doc.projectId,
    connector: doc.connector,
    site: doc.site,
    last4: doc.last4,
    state: doc.state,
    reason: doc.reason,
    lastReadAt: doc.lastReadAt,
    connectedAt: doc.connectedAt,
  };
}

function secrets(db: Firestore) {
  return db.collection(RECORD_COLLECTIONS.sourceSecrets);
}

/** The person a grant speaks for: the person, or the holder of an agent's key. */
function holderOf(grant: ActorGrant): string {
  return grant.principalId;
}

/**
 * Keep a sealed key for a source the caller already attached (attachSource
 * authorized "sources"). Connecting again replaces the key and starts the
 * read over.
 */
export async function saveSourceSecret(
  db: Firestore,
  grant: ActorGrant,
  source: RecordSource,
  input: {
    connector: SourceConnector;
    site: string | null;
    sealed: Sealed;
    last4: string;
  },
  now: Date,
): Promise<SourceConnection> {
  const doc = secretSchema.parse({
    sourceId: source.id,
    projectId: source.projectId,
    holderId: holderOf(grant),
    connectedBy: grant.actor,
    connector: input.connector,
    site: input.site,
    last4: input.last4,
    sealed: input.sealed,
    connectedAt: now.toISOString(),
    state: "reading",
    reason: null,
    lastReadAt: null,
    lastTriedAt: null,
    cursor: {},
  });
  await secrets(db).doc(source.id).set(doc);
  return view(doc);
}

/** Connections for these projects; the caller decides who may see them. */
export async function readConnections(
  db: Firestore,
  projectIds: readonly string[],
): Promise<SourceConnection[]> {
  const found: SourceConnection[] = [];
  for (let i = 0; i < projectIds.length; i += 30) {
    const snap = await secrets(db)
      .where("projectId", "in", projectIds.slice(i, i + 30))
      .get();
    for (const d of snap.docs) {
      const doc = secretSchema.safeParse(d.data()).data;
      if (doc) {
        found.push(view(doc));
      }
    }
  }
  return found;
}

/** Every source with a key, for the nightly reader. */
export async function listKeyedSources(
  db: Firestore,
): Promise<SourceConnection[]> {
  const snap = await secrets(db).get();
  return snap.docs.flatMap((d) => {
    const doc = secretSchema.safeParse(d.data()).data;
    return doc ? [view(doc)] : [];
  });
}

/**
 * The reader's one way to a key: opened in memory for one read, never
 * stored or returned anywhere else. Throws SealUnavailable when the server
 * can't open it.
 */
export async function openSourceKey(
  db: Firestore,
  sourceId: string,
): Promise<{
  key: string;
  sealed: Sealed;
  connection: SourceConnection;
  cursor: ReadCursor;
  holderId: string;
} | null> {
  const snap = await secrets(db).doc(sourceId).get();
  const doc = snap.exists ? secretSchema.safeParse(snap.data()).data : null;
  if (!doc) {
    return null;
  }
  return {
    key: open(doc.sealed, doc.projectId, doc.sourceId),
    sealed: doc.sealed,
    connection: view(doc),
    cursor: doc.cursor,
    holderId: doc.holderId,
  };
}

/**
 * Put a renewed key where the one it renews was. "gone" when the source was
 * removed meanwhile, "changed" when it was connected again or renewed by
 * another read: then nothing is stored.
 */
export async function replaceSourceKey(
  db: Firestore,
  connection: SourceConnection,
  was: Sealed,
  key: string,
): Promise<"kept" | "gone" | "changed"> {
  const sealed = seal(key, connection.projectId, connection.sourceId);
  const ref = secrets(db).doc(connection.sourceId);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const doc = secretSchema.safeParse(snap.data()).data;
    if (!snap.exists || !doc) {
      return "gone";
    }
    if (doc.sealed.data !== was.data) {
      return "changed";
    }
    tx.update(ref, { sealed });
    return "kept";
  });
}

/** What a read came to, for the person to see on Sources. */
export async function noteRead(
  db: Firestore,
  sourceId: string,
  outcome:
    | { state: "reading"; cursor: ReadCursor }
    | { state: Exclude<ReadState, "reading">; reason: string },
  now: Date,
): Promise<void> {
  const ref = secrets(db).doc(sourceId);
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) {
      return; // Disconnected while it was being read.
    }
    const at = now.toISOString();
    tx.update(
      ref,
      outcome.state === "reading"
        ? {
            state: "reading",
            reason: null,
            lastReadAt: at,
            lastTriedAt: at,
            cursor: outcome.cursor,
          }
        : { state: outcome.state, reason: outcome.reason, lastTriedAt: at },
    );
  });
}

/** A key on its way out: still sealed, to be ended once it's deleted here. */
export interface HeldKey {
  readonly ref: DocumentReference;
  readonly data: unknown;
}

/**
 * End keys at the services that gave them. Runs after they are deleted here,
 * or beside it, and never throws: a service that doesn't answer can't keep
 * someone from removing a source, a project or their account.
 */
export async function endKeys(held: readonly HeldKey[]): Promise<void> {
  await Promise.all(
    held.map(async ({ data }) => {
      const doc = secretSchema.safeParse(data).data;
      const end = doc ? readerOf(doc.connector).end : undefined;
      if (!doc || !end) {
        return;
      }
      try {
        await end(open(doc.sealed, doc.projectId, doc.sourceId), true, {});
      } catch (error) {
        logger.error(
          "[sources] deleted here, not ended at the service",
          doc.connector,
          doc.sourceId,
          error instanceof Error ? error.name : "UnknownError",
        );
      }
    }),
  );
}

/** Reads, for a transaction that removes the source: the key to delete with it. */
export async function sourceSecretIn(
  tx: Transaction,
  db: Firestore,
  sourceId: string,
): Promise<HeldKey> {
  const snap = await tx.get(secrets(db).doc(sourceId));
  return { ref: snap.ref, data: snap.data() };
}

/** Reads, for a transaction that removes people: the keys they brought here. */
export async function heldSecretsIn(
  tx: Transaction,
  db: Firestore,
  projectId: string,
  holderIds: readonly string[],
): Promise<HeldKey[]> {
  if (holderIds.length === 0) {
    return [];
  }
  const snaps = await Promise.all(
    holderIds.map((uid) =>
      tx.get(
        secrets(db)
          .where("projectId", "==", projectId)
          .where("holderId", "==", uid),
      ),
    ),
  );
  return snaps.flatMap((snap) =>
    snap.docs.map((d) => ({ ref: d.ref, data: d.data() })),
  );
}

async function deleteWhere(
  db: Firestore,
  field: "projectId" | "holderId",
  value: string,
): Promise<number> {
  const snap = await secrets(db).where(field, "==", value).get();
  const held = snap.docs.map((d) => ({ ref: d.ref, data: d.data() }));
  for (let i = 0; i < snap.docs.length; i += 400) {
    const batch = db.batch();
    for (const d of snap.docs.slice(i, i + 400)) {
      batch.delete(d.ref);
    }
    await batch.commit();
  }
  await endKeys(held);
  return snap.size;
}

/** A project is deleted: every key brought for it goes. */
export function deleteProjectSourceSecrets(
  db: Firestore,
  projectId: string,
): Promise<number> {
  return deleteWhere(db, "projectId", projectId);
}

/** An account is deleted: every key it brought, on any project, goes. */
export function deleteHolderSourceSecrets(
  db: Firestore,
  uid: string,
): Promise<number> {
  return deleteWhere(db, "holderId", uid);
}
