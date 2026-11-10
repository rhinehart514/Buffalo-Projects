import "server-only";

import { createHash, randomBytes } from "node:crypto";

import type { Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import {
  exchangeSchema,
  type Exchange,
  type MoveKind,
  type OpenExchange,
} from "./contracts";
import { applyMove, openExchange } from "./core";

import { BuildInvalid } from "@/lib/operationErrors";
import { adminDb } from "@/services/firebaseAdmin";

// builders/{uid}/exchanges/{id}   one Exchange, owned by the person who opened it
// exchangeLinks/{sha256(token)}   who and which exchange a link opens; the token itself is never stored

const LINK_DAYS = 60;
const OPEN_LIMIT = 200;

const exchanges = (uid: string, db: Firestore) =>
  db.collection("builders").doc(uid).collection("exchanges");
const links = (db: Firestore) => db.collection("exchangeLinks");

const linkSchema = z.object({
  uid: z.string().min(1),
  exchangeId: z.string().min(1),
  expiresAt: z.string().datetime(),
});

const hashToken = (token: string) =>
  createHash("sha256").update(token).digest("hex");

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
  return snapshot.docs.flatMap((doc) => {
    const parsed = exchangeSchema.safeParse(doc.data());
    return parsed.success ? [parsed.data] : [];
  });
}

export async function createExchange(
  uid: string,
  input: OpenExchange,
  options: { db?: Firestore; now?: Date } = {},
): Promise<Exchange> {
  const db = options.db ?? adminDb;
  const ref = exchanges(uid, db).doc();
  const exchange = openExchange(input, ref.id, options.now ?? new Date());
  await ref.set(exchange);
  return exchange;
}

/** Read, apply one move under the rules, and write, in one transaction. */
async function moveIn(
  uid: string,
  exchangeId: string,
  input: { did: MoveKind; note?: string | undefined },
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
    return next;
  });
}

export function ownerMove(
  uid: string,
  exchangeId: string,
  input: { did: MoveKind; note?: string | undefined },
  options: { db?: Firestore; now?: Date } = {},
): Promise<Exchange> {
  return moveIn(uid, exchangeId, input, "owner", options);
}

/**
 * The other side moves without the person's own link: an employer answering a
 * pooled question. Recorded exactly as a link move, because it is their act.
 */
export function otherSideMove(
  uid: string,
  exchangeId: string,
  input: { did: MoveKind; note?: string | undefined },
  options: { db?: Firestore; now?: Date } = {},
): Promise<Exchange> {
  return moveIn(uid, exchangeId, input, "link", options);
}

/** The owner has looked: anything the other side wrote is no longer news. */
export async function markSeen(
  uid: string,
  exchangeId: string,
  options: { db?: Firestore; now?: Date } = {},
): Promise<void> {
  const db = options.db ?? adminDb;
  const ref = exchanges(uid, db).doc(exchangeId);
  const snapshot = await ref.get();
  if (!snapshot.exists) {
    throw new ExchangeNotFound();
  }
  await ref.set(
    { seenAt: (options.now ?? new Date()).toISOString() },
    { merge: true },
  );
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
  input: { did: MoveKind; note?: string | undefined },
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
