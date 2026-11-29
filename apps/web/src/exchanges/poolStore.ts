import "server-only";

import type { Firestore } from "firebase-admin/firestore";

import type { Exchange } from "./contracts";
import { pooledAskId, pooledAskSchema, type PooledAsk } from "./pool";
import { otherSideMove } from "./store";

import { adminDb } from "@/services/firebaseAdmin";

// jobAsks/{organizationSlug__jobId}   one job's question and everyone waiting on it

const asks = (db: Firestore) => db.collection("jobAsks");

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
  if (exchange.kind !== "question" || !slug || !jobId) {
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

/** Every pooled question, or one Organization's when `organizationSlug` is given. */
export async function listPooledAsks(
  db: Firestore = adminDb,
  organizationSlug?: string,
): Promise<PooledAsk[]> {
  const snapshot = await (
    organizationSlug === undefined
      ? asks(db)
      : asks(db).where("organizationSlug", "==", organizationSlug)
  )
    .limit(500)
    .get();
  return snapshot.docs.flatMap((doc) => {
    const parsed = pooledAskSchema.safeParse(doc.data());
    return parsed.success ? [parsed.data] : [];
  });
}

/**
 * The employer answers these questions. The answer is kept once, and every
 * person waiting gets it on their own exchange as the employer's move. A
 * question already answered is left as it was.
 */
export async function answerPooledAsks(
  askIds: readonly string[],
  note: string,
  options: { db?: Firestore; now?: Date } = {},
): Promise<void> {
  const db = options.db ?? adminDb;
  const now = options.now ?? new Date();
  for (const id of askIds) {
    const ask = pooledAskSchema.safeParse(
      (await asks(db).doc(id).get()).data(),
    );
    if (!ask.success || ask.data.answer !== null) {
      continue;
    }
    await asks(db)
      .doc(id)
      .update({ answer: { note, at: now.toISOString() } });
    // One asker's exchange having moved on (withdrawn, say) must not stop the rest.
    await Promise.allSettled(
      ask.data.askers.map((asker) =>
        otherSideMove(
          asker.uid,
          asker.exchangeId,
          { did: "answered", note },
          { db, now },
        ),
      ),
    );
  }
}
