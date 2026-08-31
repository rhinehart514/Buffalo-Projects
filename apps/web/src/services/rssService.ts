import { adminDb } from "@/services/firebaseAdmin";

interface RssFeed {
  id: string;
  feedUrl: string;
  title?: string;
  createdAt: Date | null;
}

function storedDate(value: unknown): Date | null {
  try {
    const candidate =
      value instanceof Date
        ? value
        : value && typeof value === "object" && "toDate" in value
          ? (value as { toDate?: () => unknown }).toDate?.()
          : null;
    return candidate instanceof Date && !Number.isNaN(candidate.getTime())
      ? candidate
      : null;
  } catch {
    return null;
  }
}

function rssFeedsRef(builderId: string) {
  return adminDb.collection("builders").doc(builderId).collection("rssFeeds");
}

/** List saved legacy feeds so their owner can inspect and remove them. */
export async function listFeeds(builderId: string): Promise<RssFeed[]> {
  const snap = await rssFeedsRef(builderId).orderBy("createdAt", "desc").get();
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
export async function removeFeed(builderId: string, id: string): Promise<void> {
  await rssFeedsRef(builderId).doc(id).delete();
}
