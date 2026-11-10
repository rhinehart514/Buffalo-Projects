import "server-only";

import { createHash, randomBytes } from "node:crypto";

import type { Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import type { Exchange } from "./contracts";
import {
  pickQuestions,
  pooledAskId,
  pooledAskSchema,
  replyAsMove,
  type PooledAsk,
  type ReadAnswer,
} from "./pool";
import { otherSideMove } from "./store";

import { adminDb } from "@/services/firebaseAdmin";

// jobAsks/{organizationSlug__jobId}   one job's question and everyone waiting on it
// employerReads/{sha256(token)}       the up-to-eight questions one link puts to an employer

const READ_DAYS = 30;

const asks = (db: Firestore) => db.collection("jobAsks");
const reads = (db: Firestore) => db.collection("employerReads");

const readSchema = z.object({
  organizationSlug: z.string().min(1),
  organizationName: z.string().min(1),
  askIds: z.array(z.string().min(1)).min(1),
  expiresAt: z.string().datetime(),
});

const hashToken = (token: string) =>
  createHash("sha256").update(token).digest("hex");

/**
 * Add a person's sent ask to its job's pool. Only an ask about a known
 * Organization's job is pooled; anything else stays between the two people.
 */
export async function joinPool(
  uid: string,
  exchange: Exchange,
  options: { db?: Firestore; now?: Date } = {},
): Promise<boolean> {
  const slug = exchange.with.organizationSlug;
  const jobId = exchange.about?.jobId;
  if (exchange.kind !== "ask" || !slug || !jobId) {
    return false;
  }
  const db = options.db ?? adminDb;
  const now = (options.now ?? new Date()).toISOString();
  const ref = asks(db).doc(pooledAskId(slug, jobId));
  await db.runTransaction(async (transaction) => {
    const existing = pooledAskSchema.safeParse(
      (await transaction.get(ref)).data(),
    );
    const asker = { uid, exchangeId: exchange.id };
    if (existing.success) {
      if (existing.data.askers.some((item) => item.uid === uid)) {
        return;
      }
      transaction.update(ref, {
        askers: [...existing.data.askers, asker],
        askerIds: [...existing.data.askerIds, uid],
        lastAskedAt: now,
      });
      return;
    }
    const ask: PooledAsk = {
      id: ref.id,
      organizationSlug: slug,
      organizationName: exchange.with.name,
      jobId,
      subject: exchange.subject,
      askers: [asker],
      askerIds: [uid],
      firstAskedAt: now,
      lastAskedAt: now,
      answer: null,
    };
    transaction.set(ref, ask);
  });
  return true;
}

/** Take one person out of every pool, when their account is deleted. */
export async function leavePools(
  uid: string,
  db: Firestore = adminDb,
): Promise<number> {
  const snapshot = await asks(db)
    .where("askerIds", "array-contains", uid)
    .get();
  await Promise.all(
    snapshot.docs.map(async (doc) => {
      const parsed = pooledAskSchema.safeParse(doc.data());
      if (parsed.success) {
        await doc.ref.update({
          askers: parsed.data.askers.filter((asker) => asker.uid !== uid),
          askerIds: parsed.data.askerIds.filter((id) => id !== uid),
        });
      }
    }),
  );
  return snapshot.docs.length;
}

export async function listPooledAsks(
  db: Firestore = adminDb,
): Promise<PooledAsk[]> {
  const snapshot = await asks(db).limit(500).get();
  return snapshot.docs.flatMap((doc) => {
    const parsed = pooledAskSchema.safeParse(doc.data());
    return parsed.success ? [parsed.data] : [];
  });
}

/** Issue one link carrying an employer's most-waited-on unanswered questions. */
export async function createEmployerRead(
  organizationSlug: string,
  options: { db?: Firestore; now?: Date } = {},
): Promise<{ token: string; questions: number } | null> {
  const db = options.db ?? adminDb;
  const now = options.now ?? new Date();
  const mine = (await listPooledAsks(db)).filter(
    (ask) => ask.organizationSlug === organizationSlug,
  );
  const picked = pickQuestions(mine);
  const [first] = picked;
  if (!first) {
    return null;
  }
  const token = randomBytes(18).toString("base64url");
  const expires = new Date(now);
  expires.setUTCDate(expires.getUTCDate() + READ_DAYS);
  await reads(db)
    .doc(hashToken(token))
    .set({
      organizationSlug,
      organizationName: first.organizationName,
      askIds: picked.map((ask) => ask.id),
      createdAt: now.toISOString(),
      expiresAt: expires.toISOString(),
    });
  return { token, questions: picked.length };
}

interface OpenRead {
  readonly organizationName: string;
  readonly asks: PooledAsk[];
}

/** The questions a link carries, or nothing if it is unknown or expired. */
export async function employerRead(
  token: string,
  options: { db?: Firestore; now?: Date } = {},
): Promise<OpenRead | null> {
  if (!/^[\w-]{20,40}$/.test(token)) {
    return null;
  }
  const db = options.db ?? adminDb;
  const read = readSchema.safeParse(
    (await reads(db).doc(hashToken(token)).get()).data(),
  );
  if (
    !read.success ||
    Date.parse(read.data.expiresAt) < (options.now ?? new Date()).getTime()
  ) {
    return null;
  }
  const found = await Promise.all(
    read.data.askIds.map(async (id) =>
      pooledAskSchema.safeParse((await asks(db).doc(id).get()).data()),
    ),
  );
  return {
    organizationName: read.data.organizationName,
    asks: found.flatMap((item) => (item.success ? [item.data] : [])),
  };
}

/**
 * The employer answers one question. The answer is kept once, and every person
 * waiting gets it on their own exchange as the employer's move. A question
 * already answered is left as it was.
 */
export async function answerEmployerRead(
  token: string,
  answer: ReadAnswer,
  options: { db?: Firestore; now?: Date } = {},
): Promise<OpenRead | null> {
  const db = options.db ?? adminDb;
  const now = options.now ?? new Date();
  const open = await employerRead(token, { db, now });
  const ask = open?.asks.find((item) => item.id === answer.askId);
  if (!open || !ask) {
    return null;
  }
  if (ask.answer === null) {
    const move = replyAsMove(answer);
    await asks(db)
      .doc(ask.id)
      .update({ answer: { ...move, at: now.toISOString() } });
    // One asker's exchange having moved on (withdrawn, say) must not stop the rest.
    await Promise.allSettled(
      ask.askers.map((asker) =>
        otherSideMove(asker.uid, asker.exchangeId, move, { db, now }),
      ),
    );
  }
  return employerRead(token, { db, now });
}
