import { NextResponse } from "next/server";

import {
  exchangeCalendarCode,
  refreshCalendarAccessToken,
  storeCalendarCredentials,
} from "@/services/calendarService";
import { recordDiscoveryEvent } from "@/services/discoveryAnalyticsService";
import { logger } from "@/utils/logger";

/**
 * GET /api/google/callback
 * Google Calendar OAuth callback. Mirrors /api/github/callback: decode the
 * signed state, exchange the code for a refresh token, store it (encrypted)
 * on the builder, redirect back with a status flag.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const oauthError = url.searchParams.get("error");
  const siteUrl =
    process.env["NEXT_PUBLIC_SITE_URL"] || "http://localhost:3000";

  let returnPath = "/app/settings";
  const landing = (params: Record<string, string>): string => {
    const u = new URL(returnPath, siteUrl);
    for (const [key, value] of Object.entries(params)) {
      u.searchParams.set(key, value);
    }
    return u.toString();
  };

  if (oauthError) {
    return NextResponse.redirect(
      `${siteUrl}/app/settings?calendar=error&reason=denied`,
    );
  }
  if (!code || !state) {
    return NextResponse.redirect(
      `${siteUrl}/app/settings?calendar=error&reason=missing_params`,
    );
  }

  let uid: string;
  try {
    const decoded = JSON.parse(
      Buffer.from(state, "base64url").toString("utf8"),
    ) as { uid: string; ts: number; returnTo?: string };
    uid = decoded.uid;
    if (
      decoded.returnTo &&
      decoded.returnTo.startsWith("/") &&
      !decoded.returnTo.startsWith("//")
    ) {
      returnPath = decoded.returnTo;
    }
    if (Date.now() - decoded.ts > 10 * 60 * 1000) {
      return NextResponse.redirect(
        landing({ calendar: "error", reason: "expired" }),
      );
    }
  } catch (err) {
    logger.error("Failed to decode Google OAuth state:", err);
    return NextResponse.redirect(
      `${siteUrl}/app/settings?calendar=error&reason=invalid_state`,
    );
  }

  const redirectUri =
    process.env["GOOGLE_REDIRECT_URI"] || `${siteUrl}/api/google/callback`;

  try {
    const { refreshToken } = await exchangeCalendarCode(code, redirectUri);
    if (!refreshToken) {
      // No refresh token usually means the user already granted access and
      // Google didn't re-issue one. `prompt=consent` should prevent this;
      // surface it so the builder can retry.
      return NextResponse.redirect(
        landing({ calendar: "error", reason: "no_refresh_token" }),
      );
    }

    // Best-effort: resolve the connected account email for the settings card.
    let email: string | undefined;
    try {
      const accessToken = await refreshCalendarAccessToken(refreshToken);
      if (accessToken) {
        const infoRes = await fetch(
          "https://www.googleapis.com/oauth2/v2/userinfo",
          { headers: { Authorization: `Bearer ${accessToken}` } },
        );
        if (infoRes.ok) {
          const info = (await infoRes.json()) as { email?: string };
          email = info.email;
        }
      }
    } catch {
      // Email is cosmetic; never block the connect on it.
    }

    await storeCalendarCredentials(uid, {
      refreshToken,
      ...(email ? { email } : {}),
    });

    await recordDiscoveryEvent("source_connected", {
      builderId: uid,
      provider: "google_calendar",
    });

    return NextResponse.redirect(landing({ calendar: "connected" }));
  } catch (err) {
    logger.error("Google Calendar OAuth callback failed:", err);
    return NextResponse.redirect(
      landing({ calendar: "error", reason: "exchange_failed" }),
    );
  }
}
