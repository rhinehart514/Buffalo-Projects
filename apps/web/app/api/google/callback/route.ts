import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { OAUTH_STATE_COOKIE, verifyOAuthState } from "@/lib/oauthState";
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
export async function GET(request: NextRequest) {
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

  const verified = verifyOAuthState(
    state,
    request.cookies.get(OAUTH_STATE_COOKIE.google)?.value,
  );
  if (!verified) {
    return NextResponse.redirect(
      `${siteUrl}/app/settings?calendar=error&reason=invalid_state`,
    );
  }
  const uid = verified.uid;
  if (verified.returnTo) {
    returnPath = verified.returnTo;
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

    const successResponse = NextResponse.redirect(
      landing({ calendar: "connected" }),
    );
    successResponse.cookies.set(OAUTH_STATE_COOKIE.google, "", {
      path: "/",
      maxAge: 0,
    });
    return successResponse;
  } catch (err) {
    logger.error("Google Calendar OAuth callback failed:", err);
    return NextResponse.redirect(
      landing({ calendar: "error", reason: "exchange_failed" }),
    );
  }
}
