import { NextResponse } from "next/server";

import { isAuthorizedCron } from "@/lib/cronAuth";
import { adminDb } from "@/services/firebaseAdmin";
import { pollFeedForBuilder } from "@/services/rssService";
import { logger } from "@/utils/logger";

const MAX_FEEDS_PER_RUN = 250;

/**
 * POST /api/cron/rss-poll
 * Walks every builder's stored RSS/Atom feeds and idempotently creates a draft
 * work entry per new post. Daily cadence. Same auth as the other crons
 * (Vercel signed header or CRON_SECRET bearer).
 */
export async function POST(request: Request) {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const deadlineMs = Date.now() + 50_000;

  // Collection-group over every builder's rssFeeds subcollection.
  const feedsSnap = await adminDb
    .collectionGroup("rssFeeds")
    .limit(MAX_FEEDS_PER_RUN)
    .get()
    .catch(() => null);

  if (!feedsSnap) {
    return NextResponse.json({ ok: true, feeds: 0, created: 0 });
  }

  let feedsPolled = 0;
  let createdTotal = 0;

  for (const doc of feedsSnap.docs) {
    if (Date.now() > deadlineMs) {
      break;
    }
    const builderId = doc.ref.parent.parent?.id;
    const feedUrl = (doc.data() as { feedUrl?: string }).feedUrl;
    if (!builderId || !feedUrl) {
      continue;
    }
    try {
      const { created } = await pollFeedForBuilder(builderId, feedUrl);
      createdTotal += created;
      feedsPolled++;
    } catch (err) {
      logger.warn("rss-poll feed failed", err);
    }
  }

  return NextResponse.json({
    ok: true,
    feeds: feedsPolled,
    created: createdTotal,
  });
}

export const GET = POST;
