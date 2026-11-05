import type { Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import { storedDateSchema } from "@/domain/storedDate";
import { adminDb } from "@/services/firebaseAdmin";

interface RssFeed {
  id: string;
  feedUrl: string;
  title?: string;
  createdAt: Date | null;
}

function storedDate(value: unknown): Date | null {
  // Legacy RSS records accept SDK timestamps and Dates, never serialized dates.
  if (z.union([z.string(), z.number()]).safeParse(value).success) {
    return null;
  }
  const parsed = storedDateSchema.safeParse(value);
  return parsed.success ? (parsed.data ?? null) : null;
}

function rssFeedsRef(builderId: string, db: Firestore) {
  return db.collection("builders").doc(builderId).collection("rssFeeds");
}

/** List saved legacy feeds so their owner can inspect and remove them. */
export async function listFeeds(
  builderId: string,
  db: Firestore = adminDb,
): Promise<RssFeed[]> {
  const snap = await rssFeedsRef(builderId, db)
    .orderBy("createdAt", "desc")
    .get();
  return snap.docs.map((doc) => {
    const data = doc.data() as Record<string, unknown>;
    return {
      id: doc.id,
      feedUrl: (data["feedUrl"] as string) ?? "",
      ...(data["title"] ? { title: data["title"] as string } : {}),
      createdAt: storedDate(data["createdAt"]),
    };
  });
}

/** Remove a saved feed. No feed-poll automation is active. */
export async function removeFeed(
  builderId: string,
  id: string,
  db: Firestore = adminDb,
): Promise<void> {
  await rssFeedsRef(builderId, db).doc(id).delete();
}
