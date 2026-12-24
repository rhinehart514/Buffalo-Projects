import "server-only";

import { randomBytes, randomUUID } from "node:crypto";

import type { Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import {
  exchangeSchema,
  type Exchange,
  type MoveKind,
  type OpenExchange,
} from "./contracts";
import { applyMove, openExchange } from "./core";
import {
  EXCHANGE_ATTENTION_COLLECTION,
  EXCHANGE_LINKS_COLLECTION,
} from "./personalData";

import { hashToken } from "@/lib/hashToken";
import { BuildInvalid } from "@/lib/operationErrors";
import { adminDb } from "@/services/firebaseAdmin";

// builders/{uid}/exchanges/{id}   one Exchange, owned by the person who opened it
// exchangeLinks/{sha256(token)}   who and which exchange a link opens; the token itself is never stored

const LINK_DAYS = 60;
const OPEN_LIMIT = 200;

const exchanges = (uid: string, db: Firestore) =>
  db.collection("builders").doc(uid).collection("exchanges");
const links = (db: Firestore) => db.collection(EXCHANGE_LINKS_COLLECTION);

const linkSchema = z.object({
  uid: z.string().min(1),
  exchangeId: z.string().min(1),
  expiresAt: z.string().datetime(),
});

// exchangeAttention/{uid}   set when someone other than the owner moves on one of their exchanges
const attention = (db: Firestore) =>
  db.collection(EXCHANGE_ATTENTION_COLLECTION);

export class ExchangeNotFound extends BuildInvalid {
  constructor() {
    super("That exchange doesn't exist.");
  }
}

export async function listExchanges(
  uid: string,
  db: Firestore = adminDb,
): Promise<Exchange[]> {
  const snapshot = await exchanges(uid, db)
    .orderBy("updatedAt", "desc")
    .limit(OPEN_LIMIT)
    .get();
  // A stored share is retired: projects are shared by /s/ links now.
  return snapshot.docs.flatMap((doc) => {
    const parsed = exchangeSchema.safeParse(doc.data());
    return parsed.success && parsed.data.kind !== "share" ? [parsed.data] : [];
  });
}

export async function createExchange(
  uid: string,
  input: OpenExchange,
  options: { db?: Firestore; now?: Date } = {},
): Promise<Exchange> {
  const db = options.db ?? adminDb;
  const ref = exchanges(uid, db).doc(randomUUID());
  const exchange = openExchange(input, ref.id, options.now ?? new Date());
  await ref.set(exchange);
  return exchange;
}

/** Read, apply one move under the rules, and write, in one transaction. */
async function moveIn(
  uid: string,
  exchangeId: string,
  input: {
    did: MoveKind;
    note?: string | undefined;
    address?: string | undefined;
  },
  actor: "owner" | "link" | "system",
  options: { db?: Firestore; now?: Date },
): Promise<Exchange> {
  const db = options.db ?? adminDb;
  const ref = exchanges(uid, db).doc(exchangeId);
  return db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(ref);
    const parsed = exchangeSchema.safeParse(snapshot.data());
    if (!parsed.success) {
      throw new ExchangeNotFound();
    }
    const next = applyMove(
      parsed.data,
      input,
      actor,
      options.now ?? new Date(),
    );
    transaction.set(ref, next);
    if (actor !== "owner") {
      // Someone else moved: the owner may not be looking, so leave a marker.
      transaction.set(attention(db).doc(uid), { at: next.updatedAt });
    }
    return next;
  });
}

/**
 * The other side moves without the person's own link: an employer answering a
 * pooled question. Recorded exactly as a link move, because it is their act.
 */
export function otherSideMove(
  uid: string,
  exchangeId: string,
  input: {
    did: MoveKind;
    note?: string | undefined;
    address?: string | undefined;
  },
  options: { db?: Firestore; now?: Date } = {},
): Promise<Exchange> {
  return moveIn(uid, exchangeId, input, "link", options);
}

/**
 * A link the owner hands to the other side. Each call issues a new one; older
 * links keep working until they expire, so a link already sent is never broken.
 */
export async function createLink(
  uid: string,
  exchangeId: string,
  options: { db?: Firestore; now?: Date } = {},
): Promise<string> {
  const db = options.db ?? adminDb;
  const now = options.now ?? new Date();
  const snapshot = await exchanges(uid, db).doc(exchangeId).get();
  const parsed = exchangeSchema.safeParse(snapshot.data());
  if (!parsed.success) {
    throw new ExchangeNotFound();
  }
  const token = randomBytes(18).toString("base64url");
  const expires = new Date(now);
  expires.setUTCDate(expires.getUTCDate() + LINK_DAYS);
  await links(db).doc(hashToken(token)).set({
    uid,
    exchangeId,
    createdAt: now.toISOString(),
    expiresAt: expires.toISOString(),
  });
  return token;
}

interface Linked {
  readonly uid: string;
  readonly exchange: Exchange;
}

/** The exchange a link opens, or nothing if the link is unknown or expired. */
export async function exchangeForLink(
  token: string,
  options: { db?: Firestore; now?: Date } = {},
): Promise<Linked | null> {
  if (!/^[\w-]{20,40}$/.test(token)) {
    return null;
  }
  const db = options.db ?? adminDb;
  const link = linkSchema.safeParse(
    (await links(db).doc(hashToken(token)).get()).data(),
  );
  if (
    !link.success ||
    Date.parse(link.data.expiresAt) < (options.now ?? new Date()).getTime()
  ) {
    return null;
  }
  const snapshot = await exchanges(link.data.uid, db)
    .doc(link.data.exchangeId)
    .get();
  const parsed = exchangeSchema.safeParse(snapshot.data());
  return parsed.success ? { uid: link.data.uid, exchange: parsed.data } : null;
}

/** The other side acts through the link. The rules decide what they may do. */
export async function linkMove(
  token: string,
  input: {
    did: MoveKind;
    note?: string | undefined;
    address?: string | undefined;
  },
  options: { db?: Firestore; now?: Date } = {},
): Promise<Linked | null> {
  const linked = await exchangeForLink(token, options);
  if (!linked) {
    return null;
  }
  const exchange = await moveIn(
    linked.uid,
    linked.exchange.id,
    input,
    "link",
    options,
  );
  return { uid: linked.uid, exchange };
}

/** People with something new from the other side since they were last told. */
export async function peopleNeedingAttention(
  db: Firestore = adminDb,
  limit = 100,
): Promise<string[]> {
  const snapshot = await attention(db).limit(limit).get();
  return snapshot.docs.map((doc) => doc.id);
}

/** Clear one person's marker once they have been told, or there was nothing to tell. */
export async function clearAttention(
  uid: string,
  db: Firestore = adminDb,
): Promise<void> {
  await attention(db).doc(uid).delete();
}
