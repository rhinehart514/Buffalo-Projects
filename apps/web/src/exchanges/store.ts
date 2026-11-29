import "server-only";

import { createHash, randomBytes, randomUUID } from "node:crypto";

import type { Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import {
  exchangeSchema,
  type Exchange,
  type MoveKind,
  type IncomingQuestion,
  type OpenExchange,
} from "./contracts";
import {
  applyMove,
  isClosed,
  openExchange,
  receiveQuestion,
  recordOpen,
  passOn,
  PASS_ON_LIMIT,
} from "./core";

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

// exchangeAttention/{uid}   set when someone other than the owner moves on one of their exchanges
const attention = (db: Firestore) => db.collection("exchangeAttention");

/** The marker a move by someone else leaves, so the notice run finds this person. */
export const attentionRef = (uid: string, db: Firestore = adminDb) =>
  attention(db).doc(uid);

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

/** Point one Exchange at a different project, leaving everything else as it is. */
export async function retargetProject(
  uid: string,
  exchangeId: string,
  projectId: string,
  db: Firestore = adminDb,
): Promise<void> {
  await exchanges(uid, db)
    .doc(exchangeId)
    .set({ about: { projectId } }, { merge: true });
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

export function ownerMove(
  uid: string,
  exchangeId: string,
  input: {
    did: MoveKind;
    note?: string | undefined;
    address?: string | undefined;
  },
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
  input: {
    did: MoveKind;
    note?: string | undefined;
    address?: string | undefined;
  },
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
  const parsed = exchangeSchema.safeParse((await ref.get()).data());
  if (!parsed.success) {
    throw new ExchangeNotFound();
  }
  // Always strictly after the last move, so looking in the same instant the
  // other side moved still counts as having seen it.
  const latest = Date.parse(parsed.data.updatedAt);
  const seenAt = new Date(
    Math.max((options.now ?? new Date()).getTime(), latest + 1),
  ).toISOString();
  await ref.set({ seenAt }, { merge: true });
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

// askLinks/{token}                 the standing link people put questions to one person through
// builders/{uid}/record/askLink    that person's current link

/** Unanswered questions one person can hold. Past this, new ones are refused. */
const INCOMING_OPEN_LIMIT = 40;

const askLinks = (db: Firestore) => db.collection("askLinks");
const askLinkDoc = (uid: string, db: Firestore) =>
  db.collection("builders").doc(uid).collection("record").doc("askLink");
const askLinkSchema = z.object({ token: z.string().min(1) });
const askOwnerSchema = z.object({ uid: z.string().min(1) });

/** The person's current question link, if they have made one. */
export async function readAskLink(
  uid: string,
  db: Firestore = adminDb,
): Promise<string | null> {
  const parsed = askLinkSchema.safeParse(
    (await askLinkDoc(uid, db).get()).data(),
  );
  return parsed.success ? parsed.data.token : null;
}

/** Make a question link, replacing any earlier one so the old address stops working. */
export async function createAskLink(
  uid: string,
  db: Firestore = adminDb,
): Promise<string> {
  const previous = await readAskLink(uid, db);
  const token = randomBytes(12).toString("base64url");
  if (previous) {
    await askLinks(db).doc(previous).delete();
  }
  await askLinks(db)
    .doc(token)
    .set({ uid, createdAt: new Date().toISOString() });
  await askLinkDoc(uid, db).set({ token });
  return token;
}

export async function ownerForAskLink(
  token: string,
  db: Firestore = adminDb,
): Promise<string | null> {
  if (!/^[\w-]{12,40}$/.test(token)) {
    return null;
  }
  const parsed = askOwnerSchema.safeParse(
    (await askLinks(db).doc(token).get()).data(),
  );
  if (!parsed.success) {
    return null;
  }
  // A replaced link no longer opens, even if its document lingers.
  return (await readAskLink(parsed.data.uid, db)) === token
    ? parsed.data.uid
    : null;
}

/**
 * Put a question to the person a link belongs to. Returns the asker's own link
 * to come back to for the answer, or nothing if the link is dead or the person
 * already has too many unanswered.
 */
export async function askThroughLink(
  token: string,
  input: IncomingQuestion,
  options: { db?: Firestore; now?: Date } = {},
): Promise<{ returnToken: string } | "full" | null> {
  const db = options.db ?? adminDb;
  const uid = await ownerForAskLink(token, db);
  if (!uid) {
    return null;
  }
  const open = (await listExchanges(uid, db)).filter(
    (exchange) => exchange.kind === "answer" && !isClosed(exchange),
  );
  if (open.length >= INCOMING_OPEN_LIMIT) {
    return "full";
  }
  const ref = exchanges(uid, db).doc(randomUUID());
  const received = receiveQuestion(input, ref.id, options.now ?? new Date());
  await ref.set(received);
  await attention(db).doc(uid).set({ at: received.updatedAt });
  return { returnToken: await createLink(uid, ref.id, options) };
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

/**
 * The person a project was shared with opened it. Counted on their exchange,
 * and the sender is marked to be told.
 */
export async function openShare(
  token: string,
  options: { db?: Firestore; now?: Date } = {},
): Promise<boolean> {
  const db = options.db ?? adminDb;
  const linked = await exchangeForLink(token, options);
  if (!linked || linked.exchange.kind !== "share") {
    return false;
  }
  const ref = exchanges(linked.uid, db).doc(linked.exchange.id);
  return db.runTransaction(async (transaction) => {
    const parsed = exchangeSchema.safeParse(
      (await transaction.get(ref)).data(),
    );
    if (!parsed.success) {
      return false;
    }
    const next = recordOpen(parsed.data, options.now ?? new Date());
    if (next === parsed.data) {
      return false;
    }
    transaction.set(ref, next);
    transaction.set(attention(db).doc(linked.uid), { at: next.updatedAt });
    return true;
  });
}

/**
 * The reader of a shared project says they would use it. Said once: a second
 * press changes nothing. The owner is told the same way as for an open.
 */
export async function sayWouldUse(
  token: string,
  options: { db?: Firestore; now?: Date } = {},
): Promise<boolean> {
  const db = options.db ?? adminDb;
  const linked = await exchangeForLink(token, options);
  if (
    !linked ||
    linked.exchange.kind !== "share" ||
    isClosed(linked.exchange)
  ) {
    return false;
  }
  if (linked.exchange.wouldUseAt) {
    return true;
  }
  const at = (options.now ?? new Date()).toISOString();
  await exchanges(linked.uid, db)
    .doc(linked.exchange.id)
    .set({ wouldUseAt: at, updatedAt: at }, { merge: true });
  await attention(db).doc(linked.uid).set({ at });
  return true;
}

/**
 * The reader of a shared project passes it to someone else. The new person
 * gets their own link, and the owner sees who passed it and to whom.
 */
export async function passOnShare(
  token: string,
  to: string,
  options: { db?: Firestore; now?: Date } = {},
): Promise<{ token: string } | "full" | null> {
  const db = options.db ?? adminDb;
  const linked = await exchangeForLink(token, options);
  if (
    !linked ||
    linked.exchange.kind !== "share" ||
    isClosed(linked.exchange)
  ) {
    return null;
  }
  const from = linked.exchange;
  const already = (await listExchanges(linked.uid, db)).filter(
    (exchange) =>
      exchange.passedOnBy === from.with.name &&
      exchange.about?.projectId === from.about?.projectId,
  );
  if (already.length >= PASS_ON_LIMIT) {
    return "full";
  }
  const ref = exchanges(linked.uid, db).doc(randomUUID());
  const passed = passOn(from, to, ref.id, options.now ?? new Date());
  await ref.set(passed);
  await attention(db).doc(linked.uid).set({ at: passed.updatedAt });
  return { token: await createLink(linked.uid, ref.id, options) };
}

/**
 * The person a project was shared with asks the sender something. It lands as
 * a question about that project, and they get a link back to the answer.
 */
export async function askFromShare(
  token: string,
  question: string,
  options: { db?: Firestore; now?: Date } = {},
): Promise<{ returnToken: string } | "full" | null> {
  const db = options.db ?? adminDb;
  const linked = await exchangeForLink(token, options);
  if (
    !linked ||
    linked.exchange.kind !== "share" ||
    isClosed(linked.exchange)
  ) {
    return null;
  }
  const waiting = (await listExchanges(linked.uid, db)).filter(
    (exchange) => exchange.kind === "answer" && !isClosed(exchange),
  );
  if (waiting.length >= INCOMING_OPEN_LIMIT) {
    return "full";
  }
  const ref = exchanges(linked.uid, db).doc(randomUUID());
  const received = receiveQuestion(
    { from: linked.exchange.with.name, question },
    ref.id,
    options.now ?? new Date(),
    linked.exchange.about,
  );
  await ref.set(received);
  await attention(db).doc(linked.uid).set({ at: received.updatedAt });
  const returnToken = await createLink(linked.uid, ref.id, options);
  // The share remembers it was asked from, so its page says so after a reload.
  await exchanges(linked.uid, db)
    .doc(linked.exchange.id)
    .set(
      {
        asked: [
          ...(linked.exchange.asked ?? []),
          { question, at: received.updatedAt, token: returnToken },
        ].slice(-10),
      },
      { merge: true },
    );
  return { returnToken };
}
