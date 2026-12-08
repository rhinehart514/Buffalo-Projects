import "server-only";

import { signalRecipientSchema, type RecordSignal } from "@buffalo/schema";
import { Timestamp, type Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import { composeNotice } from "./notices";

import { getBuilder } from "@/builders/service";
import {
  listIncomingResponses,
  listSentResponses,
} from "@/exchanges/projectStore";
import {
  clearAttention,
  listExchanges,
  peopleNeedingAttention,
} from "@/exchanges/store";
import { RECORD_COLLECTIONS } from "@/projectRecord/collectionsStore";
import { readSignals } from "@/projectRecord/signalStore";
import { personGrant, readSeen } from "@/projectRecord/store";
import { adminDb } from "@/services/firebaseAdmin";
import type { Mailer } from "@/services/mailer";

// builders/{uid}/record/notice   the last notice sent to this person, and whether they turned notices off

const noticeDoc = (uid: string, db: Firestore) =>
  db.collection("builders").doc(uid).collection("record").doc("notice");

const noticeSchema = z.object({
  lastKey: z.string().optional(),
  lastSentAt: z.string().optional(),
  muted: z.boolean().optional(),
  /** The last record signal this person was told about, or chose not to be. */
  signalsAfter: z.string().optional(),
});

export async function readNoticeSetting(
  uid: string,
  db: Firestore = adminDb,
): Promise<{ muted: boolean }> {
  const parsed = noticeSchema.safeParse(
    (await noticeDoc(uid, db).get()).data(),
  );
  return { muted: parsed.success && parsed.data.muted === true };
}

export async function setNoticeMuted(
  uid: string,
  muted: boolean,
  db: Firestore = adminDb,
): Promise<void> {
  await noticeDoc(uid, db).set({ muted }, { merge: true });
}

/**
 * News alone (an open, a pass-on) is sent at most this often per person, so a
 * link passed around a room is one message, not twenty. A question waiting on
 * an answer is never held.
 */
const NEWS_GAP_MS = 4 * 60 * 60 * 1000;

/**
 * How far back record news is looked for: a day and an hour, so a missed
 * hourly run loses nothing, and turning notices on never sends two weeks of
 * old news.
 */
const RECORD_LOOKBACK_MS = 25 * 60 * 60 * 1000;

function cursorAt(ms: number): string {
  const stamp = Timestamp.fromMillis(ms);
  return `${stamp.seconds}.${String(stamp.nanoseconds).padStart(9, "0")}`;
}

/** People who were sent record news lately, whether or not it reached them. */
async function peopleWithRecordNews(
  db: Firestore,
  now: Date,
): Promise<string[]> {
  const snap = await db
    .collection(RECORD_COLLECTIONS.signals)
    .where("seq", ">", Timestamp.fromMillis(now.getTime() - RECORD_LOOKBACK_MS))
    .get();
  const people = new Set<string>();
  for (const doc of snap.docs) {
    const recipient = signalRecipientSchema.safeParse(doc.get("recipient"));
    if (recipient.success && recipient.data.startsWith("p:")) {
      people.add(recipient.data.slice(2));
    }
  }
  return [...people];
}

/**
 * Record news this person hasn't seen: after the last notice, on projects they
 * can still open, and newer than when they last looked at that project.
 */
async function unseenRecordNews(
  db: Firestore,
  uid: string,
  after: string | undefined,
  now: Date,
): Promise<{ signals: RecordSignal[]; cursor: string }> {
  const floor = cursorAt(now.getTime() - RECORD_LOOKBACK_MS);
  const since = after && after > floor ? after : floor;
  const grant = personGrant(uid);
  const read = await readSignals(db, grant, { since, waitSeconds: 0 }, now);
  if (read.signals.length === 0) {
    return read;
  }
  const seen = await readSeen(db, grant, [
    ...new Set(read.signals.map((signal) => signal.projectId)),
  ]);
  return {
    signals: read.signals.filter((signal) => {
      const looked = seen[signal.projectId];
      return !looked || looked < signal.at;
    }),
    cursor: read.cursor,
  };
}

export type NoticeOutcome =
  | "sent"
  | "held"
  | "muted"
  | "nothing"
  | "already told"
  | "no address";

/**
 * Tell everyone who has something new from the other side, once. A person is
 * skipped when they turned notices off, when nothing is theirs to do, when the
 * same set of things was already sent, or when their account has no verified
 * address. Each person's marker is cleared either way, so a notice is retried
 * only if sending itself fails.
 */
export async function sendNotices(input: {
  readonly mailer: Mailer;
  readonly tableUrl: string;
  readonly db?: Firestore;
  readonly now?: Date;
  /** Reads the address to send to. Separate so a test needs no builder store. */
  readonly addressFor?: (uid: string) => Promise<string | null>;
}): Promise<{ uid: string; outcome: NoticeOutcome }[]> {
  const db = input.db ?? adminDb;
  const now = input.now ?? new Date();
  const addressFor =
    input.addressFor ??
    (async (uid: string) => {
      try {
        return (await getBuilder(uid))?.email || null;
      } catch {
        // A record that can't be read has no address we can trust.
        return null;
      }
    });
  const results: { uid: string; outcome: NoticeOutcome }[] = [];
  const flagged = new Set(await peopleNeedingAttention(db));
  const people = new Set([
    ...flagged,
    ...(await peopleWithRecordNews(db, now)),
  ]);
  for (const uid of people) {
    const saved = noticeSchema.safeParse(
      (await noticeDoc(uid, db).get()).data(),
    );
    const setting = saved.success ? saved.data : {};
    const record = await unseenRecordNews(db, uid, setting.signalsAfter, now);
    // Exchange news is read only for someone flagged since they were last
    // told: record news alone must not make an old question look new again.
    const fresh = flagged.has(uid);
    const notice = composeNotice({
      exchanges: fresh ? await listExchanges(uid, db) : [],
      incoming: fresh ? await listIncomingResponses(uid, { db }) : [],
      sent: fresh ? await listSentResponses(uid, { db }) : [],
      nowMs: now.getTime(),
      tableUrl: input.tableUrl,
      record: record.signals,
    });
    let outcome: NoticeOutcome;
    if (setting.muted) {
      outcome = "muted";
    } else if (!notice) {
      outcome = "nothing";
    } else if (notice.key === setting.lastKey) {
      outcome = "already told";
    } else if (
      !notice.asks &&
      setting.lastSentAt &&
      now.getTime() - Date.parse(setting.lastSentAt) < NEWS_GAP_MS
    ) {
      // News can wait and arrive together. The marker stays, so the next run
      // after the gap sends whatever has gathered by then.
      results.push({ uid, outcome: "held" });
      continue;
    } else {
      const to = await addressFor(uid);
      if (!to) {
        outcome = "no address";
      } else {
        await input.mailer.send({
          to,
          subject: notice.subject,
          text: notice.text,
        });
        await noticeDoc(uid, db).set(
          { lastKey: notice.key, lastSentAt: now.toISOString() },
          { merge: true },
        );
        outcome = "sent";
      }
    }
    // Told, muted or nothing new: either way this news is behind them now.
    await noticeDoc(uid, db).set(
      { signalsAfter: record.cursor },
      { merge: true },
    );
    await clearAttention(uid, db);
    results.push({ uid, outcome });
  }
  return results;
}
