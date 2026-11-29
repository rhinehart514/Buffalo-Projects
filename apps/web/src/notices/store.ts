import "server-only";

import type { Firestore } from "firebase-admin/firestore";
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
import { adminDb } from "@/services/firebaseAdmin";
import type { Mailer } from "@/services/mailer";

// builders/{uid}/record/notice   the last notice sent to this person, and whether they turned notices off

const noticeDoc = (uid: string, db: Firestore) =>
  db.collection("builders").doc(uid).collection("record").doc("notice");

const noticeSchema = z.object({
  lastKey: z.string().optional(),
  lastSentAt: z.string().optional(),
  muted: z.boolean().optional(),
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
  for (const uid of await peopleNeedingAttention(db)) {
    const saved = noticeSchema.safeParse(
      (await noticeDoc(uid, db).get()).data(),
    );
    const setting = saved.success ? saved.data : {};
    const notice = composeNotice({
      exchanges: await listExchanges(uid, db),
      incoming: await listIncomingResponses(uid, { db }),
      sent: await listSentResponses(uid, { db }),
      nowMs: now.getTime(),
      tableUrl: input.tableUrl,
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
    await clearAttention(uid, db);
    results.push({ uid, outcome });
  }
  return results;
}
