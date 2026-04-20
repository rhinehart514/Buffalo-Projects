import { NextResponse } from "next/server";

import { isAuthorizedCron } from "@/lib/cronAuth";
import {
  getDecryptedAccessToken,
  listConnectedForProvider,
  markStatus,
  upsertEvidenceSource,
} from "@/services/evidenceSourceService";
import { logger } from "@/utils/logger";

const REFRESH_WINDOW_MS = 14 * 24 * 3600 * 1000;

/**
 * POST /api/cron/instagram-token-refresh
 * Long-lived IG tokens last ~60d. Refresh any that expire within 14d.
 */
export async function POST(request: Request) {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const sources = await listConnectedForProvider("instagram");
  const refreshed: string[] = [];
  const failed: string[] = [];

  for (const source of sources) {
    const expires = source.tokenExpiresAt?.getTime() ?? 0;
    if (expires - Date.now() > REFRESH_WINDOW_MS) {
      continue;
    }

    try {
      const token = await getDecryptedAccessToken(
        source.builderId,
        "instagram",
      );
      if (!token) {
        continue;
      }

      const res = await fetch(
        `https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=${encodeURIComponent(token)}`,
      );
      if (!res.ok) {
        await markStatus(
          source.builderId,
          "instagram",
          "stale",
          "refresh-failed",
        );
        failed.push(source.builderId);
        continue;
      }
      const json = (await res.json()) as {
        access_token: string;
        expires_in: number;
      };
      const newExpiresAt = new Date(Date.now() + json.expires_in * 1000);
      await upsertEvidenceSource({
        builderId: source.builderId,
        provider: "instagram",
        externalId: source.externalId,
        accessToken: json.access_token,
        tokenExpiresAt: newExpiresAt,
      });
      refreshed.push(source.builderId);
    } catch (err) {
      logger.error("instagram token refresh error", err);
      failed.push(source.builderId);
    }
  }

  return NextResponse.json({ ok: true, refreshed, failed });
}

export const GET = POST;
