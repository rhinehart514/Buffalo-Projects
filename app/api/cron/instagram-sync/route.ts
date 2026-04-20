import { NextResponse } from "next/server";

import { isAuthorizedCron } from "@/lib/cronAuth";
import {
  getDecryptedAccessToken,
  incrementSyncCount,
  listConnectedForProvider,
  markStatus,
} from "@/services/evidenceSourceService";
import {
  normalizeInstagramMedia,
  normalizeInstagramProfile,
  type InstagramMedia,
  type InstagramProfile,
} from "@/services/normalizers/instagram";
import { logger } from "@/utils/logger";

/**
 * POST /api/cron/instagram-sync
 * Runs every 6h. For each connected IG source: fetch recent media and profile,
 * normalize into WorkEntry + followers Metric, advance lastSyncedAt.
 */
export async function POST(request: Request) {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const sources = await listConnectedForProvider("instagram");
  const results: Array<{
    builderId: string;
    posts: number;
    error?: string;
  }> = [];

  for (const source of sources) {
    try {
      const token = await getDecryptedAccessToken(
        source.builderId,
        "instagram",
      );
      if (!token) {
        await markStatus(source.builderId, "instagram", "stale", "no-token");
        continue;
      }

      // Profile
      const profileRes = await fetch(
        `https://graph.facebook.com/v20.0/${source.externalId}?fields=id,username,followers_count,media_count&access_token=${encodeURIComponent(token)}`,
      );
      if (profileRes.status === 401 || profileRes.status === 403) {
        await markStatus(
          source.builderId,
          "instagram",
          "stale",
          "token-invalid",
        );
        continue;
      }
      const profile = (await profileRes.json()) as InstagramProfile;
      await normalizeInstagramProfile(source.builderId, profile);

      // Recent media since last sync
      const since = source.lastSyncedAt
        ? Math.floor(source.lastSyncedAt.getTime() / 1000)
        : Math.floor((Date.now() - 14 * 24 * 3600 * 1000) / 1000);
      const mediaRes = await fetch(
        `https://graph.facebook.com/v20.0/${source.externalId}/media?fields=id,caption,media_type,media_url,permalink,timestamp,like_count,comments_count&since=${since}&access_token=${encodeURIComponent(token)}`,
      );
      const mediaJson = (await mediaRes.json()) as {
        data?: InstagramMedia[];
      };
      let posts = 0;
      for (const item of mediaJson.data ?? []) {
        const r = await normalizeInstagramMedia(source.builderId, item);
        if (r.workEntryId) {
          posts++;
        }
      }
      await incrementSyncCount(source.builderId, "instagram");
      results.push({ builderId: source.builderId, posts });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      logger.error("instagram sync failed", {
        builderId: source.builderId,
        err,
      });
      await markStatus(source.builderId, "instagram", "error", msg);
      results.push({ builderId: source.builderId, posts: 0, error: msg });
    }
  }

  return NextResponse.json({ ok: true, results });
}

export const GET = POST;
