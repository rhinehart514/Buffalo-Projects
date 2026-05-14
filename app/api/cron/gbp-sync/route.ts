import { NextResponse } from "next/server";

import { isAuthorizedCron } from "@/lib/cronAuth";
import {
  getDecryptedAccessToken,
  getDecryptedRefreshToken,
  getEvidenceSource,
  incrementSyncCount,
  listConnectedForProvider,
  markStatus,
  upsertEvidenceSource,
} from "@/services/evidenceSourceService";
import { normalizeGBP } from "@/services/normalizers/gbp";
import { logger } from "@/utils/logger";

/**
 * Refresh GBP access token using refresh token.
 */
async function refreshGBPToken(
  refreshToken: string,
): Promise<{ accessToken: string; expiresIn: number } | null> {
  const clientId = process.env["GOOGLE_GBP_CLIENT_ID"];
  const clientSecret = process.env["GOOGLE_GBP_CLIENT_SECRET"];

  if (!clientId || !clientSecret) {
    return null;
  }

  try {
    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: refreshToken,
        grant_type: "refresh_token",
      }),
    });

    if (!res.ok) {
      return null;
    }

    const data = (await res.json()) as {
      access_token: string;
      expires_in: number;
    };

    return {
      accessToken: data.access_token,
      expiresIn: data.expires_in,
    };
  } catch {
    return null;
  }
}

/**
 * POST /api/cron/gbp-sync
 * Runs daily. For each connected GBP source: fetch reviews and performance,
 * normalize into WorkEntry + update gbpStats.
 */
export async function POST(request: Request) {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const sources = await listConnectedForProvider("gbp");
  const results: Array<{
    builderId: string;
    reviews: number;
    error?: string;
  }> = [];

  for (const source of sources) {
    try {
      let accessToken = await getDecryptedAccessToken(source.builderId, "gbp");

      // Check if token is expired or about to expire
      const now = new Date();
      const tokenExpired = source.tokenExpiresAt && source.tokenExpiresAt < now;
      const tokenExpiringSoon =
        source.tokenExpiresAt &&
        source.tokenExpiresAt.getTime() - now.getTime() < 5 * 60 * 1000;

      if (!accessToken || tokenExpired || tokenExpiringSoon) {
        // Try to refresh
        const refreshToken = await getDecryptedRefreshToken(
          source.builderId,
          "gbp",
        );
        if (!refreshToken) {
          await markStatus(
            source.builderId,
            "gbp",
            "stale",
            "no-refresh-token",
          );
          results.push({
            builderId: source.builderId,
            reviews: 0,
            error: "no-refresh-token",
          });
          continue;
        }

        const refreshed = await refreshGBPToken(refreshToken);
        if (!refreshed) {
          await markStatus(
            source.builderId,
            "gbp",
            "stale",
            "refresh-token-invalid",
          );
          results.push({
            builderId: source.builderId,
            reviews: 0,
            error: "refresh-token-invalid",
          });
          continue;
        }

        // Update stored tokens
        const existingSource = await getEvidenceSource(source.builderId, "gbp");
        await upsertEvidenceSource({
          builderId: source.builderId,
          provider: "gbp",
          externalId: existingSource?.externalId ?? source.externalId,
          accessToken: refreshed.accessToken,
          tokenExpiresAt: new Date(Date.now() + refreshed.expiresIn * 1000),
          status: "connected",
        });

        accessToken = refreshed.accessToken;
      }

      if (!accessToken) {
        await markStatus(source.builderId, "gbp", "stale", "no-token");
        continue;
      }

      // Normalize reviews and metrics
      const result = await normalizeGBP(
        source.builderId,
        accessToken,
        source.externalId,
      );

      await incrementSyncCount(source.builderId, "gbp");
      results.push({
        builderId: source.builderId,
        reviews: result.reviewsCreated,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      logger.error("GBP sync failed", { builderId: source.builderId, err });

      if (msg === "GBP_TOKEN_INVALID") {
        await markStatus(source.builderId, "gbp", "stale", "token-invalid");
      } else {
        await markStatus(source.builderId, "gbp", "error", msg);
      }

      results.push({
        builderId: source.builderId,
        reviews: 0,
        error: msg,
      });
    }
  }

  return NextResponse.json({ ok: true, results });
}

export const GET = POST;
