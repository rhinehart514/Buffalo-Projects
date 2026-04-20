import { NextResponse } from "next/server";

import { isAuthorizedCron } from "@/lib/cronAuth";
import { parseRSS } from "@/lib/rssParse";
import {
  getDecryptedAccessToken,
  incrementSyncCount,
  listConnectedForProvider,
  markStatus,
} from "@/services/evidenceSourceService";
import { writeMetric } from "@/services/metricService";
import { normalizeSubstackItem } from "@/services/normalizers/substack";
import { logger } from "@/utils/logger";

/**
 * POST /api/cron/substack-sync — daily.
 */
export async function POST(request: Request) {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const sources = await listConnectedForProvider("substack");
  const results: Array<{
    builderId: string;
    newPosts: number;
    error?: string;
  }> = [];

  for (const source of sources) {
    try {
      const feedUrl = await getDecryptedAccessToken(
        source.builderId,
        "substack",
      );
      if (!feedUrl) {
        await markStatus(
          source.builderId,
          "substack",
          "stale",
          "missing-feed-url",
        );
        continue;
      }
      const res = await fetch(feedUrl, {
        headers: {
          "User-Agent": "BuffaloProjectsBot/1.0 (+https://buffaloprojects.com)",
        },
      });
      if (!res.ok) {
        if (res.status >= 500) {
          await markStatus(
            source.builderId,
            "substack",
            "stale",
            `http-${res.status}`,
          );
        } else {
          await markStatus(
            source.builderId,
            "substack",
            "error",
            `http-${res.status}`,
          );
        }
        continue;
      }
      const xml = await res.text();
      const feed = parseRSS(xml);
      const since = source.lastSyncedAt?.getTime() ?? 0;
      let newPosts = 0;
      for (const item of feed.items) {
        if (item.pubDate && item.pubDate.getTime() < since) {
          continue;
        }
        const r = await normalizeSubstackItem(source.builderId, item);
        if (r.workEntryId) {
          newPosts++;
        }
      }
      // Cumulative post count metric (daily bucket).
      await writeMetric({
        builderId: source.builderId,
        label: "custom",
        customLabel: "post_count",
        value: feed.items.length,
        unit: "count",
        source: "substack",
        bucketKey: new Date().toISOString().slice(0, 10),
      });
      await incrementSyncCount(source.builderId, "substack");
      results.push({ builderId: source.builderId, newPosts });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      logger.error("substack sync failed", {
        builderId: source.builderId,
        err,
      });
      await markStatus(source.builderId, "substack", "error", msg);
      results.push({ builderId: source.builderId, newPosts: 0, error: msg });
    }
  }

  return NextResponse.json({ ok: true, results });
}

export const GET = POST;
