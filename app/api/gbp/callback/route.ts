import { NextResponse } from "next/server";

import { encryptToken } from "@/lib/tokenEncryption";
import { getBuilder, updateBuilder } from "@/services/acceleratorService";
import { fetchGBPStats } from "@/services/gbpStatsService";

/**
 * GET /api/gbp/callback
 * Google OAuth callback. Exchanges code for tokens, fetches GBP profile + locations,
 * updates the builder with GBP data.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const siteUrl =
    process.env["NEXT_PUBLIC_SITE_URL"] || "http://localhost:3000";

  if (!code || !state) {
    return NextResponse.redirect(
      `${siteUrl}/dashboard?gbp=error&reason=missing_params`,
    );
  }

  let uid: string;
  try {
    const decoded = JSON.parse(
      Buffer.from(state, "base64url").toString("utf8"),
    ) as { uid: string; ts: number };
    uid = decoded.uid;
    if (Date.now() - decoded.ts > 10 * 60 * 1000) {
      return NextResponse.redirect(
        `${siteUrl}/dashboard?gbp=error&reason=expired`,
      );
    }
  } catch (err) {
    console.error("Failed to decode GBP OAuth state:", err);
    return NextResponse.redirect(
      `${siteUrl}/dashboard?gbp=error&reason=invalid_state`,
    );
  }

  const clientId = process.env["GBP_CLIENT_ID"];
  const clientSecret = process.env["GBP_CLIENT_SECRET"];
  if (!clientId || !clientSecret) {
    return NextResponse.redirect(
      `${siteUrl}/dashboard?gbp=error&reason=not_configured`,
    );
  }

  const redirectUri =
    process.env["GBP_REDIRECT_URI"] || `${siteUrl}/api/gbp/callback`;

  // Exchange code for access + refresh tokens
  let accessToken: string;
  let refreshToken: string;
  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
      }),
    });
    const tokenData = (await tokenRes.json()) as {
      access_token?: string;
      refresh_token?: string;
    };
    if (!tokenData.access_token || !tokenData.refresh_token) {
      return NextResponse.redirect(
        `${siteUrl}/dashboard?gbp=error&reason=token_failed`,
      );
    }
    accessToken = tokenData.access_token;
    refreshToken = tokenData.refresh_token;
  } catch (err) {
    console.error("Failed to exchange GBP OAuth token:", err);
    return NextResponse.redirect(
      `${siteUrl}/dashboard?gbp=error&reason=token_error`,
    );
  }

  // Fetch GBP accounts and locations, update builder
  try {
    const headers = { Authorization: `Bearer ${accessToken}` };

    // Fetch the user's GBP accounts
    const accountsRes = await fetch(
      "https://mybusinessaccountmanagement.googleapis.com/v1/accounts",
      { headers },
    );
    const accountsData = (await accountsRes.json()) as {
      accounts?: Array<{ name: string }>;
    };

    if (!accountsData.accounts?.length) {
      return NextResponse.redirect(
        `${siteUrl}/dashboard?gbp=error&reason=no_accounts`,
      );
    }

    const accountName = accountsData.accounts[0]!.name;

    // Fetch locations for the first account
    const locationsRes = await fetch(
      `https://mybusinessbusinessinformation.googleapis.com/v1/${accountName}/locations`,
      { headers },
    );
    const locationsData = (await locationsRes.json()) as {
      locations?: Array<{ name: string }>;
    };

    if (!locationsData.locations?.length) {
      return NextResponse.redirect(
        `${siteUrl}/dashboard?gbp=error&reason=no_locations`,
      );
    }

    const locationId = locationsData.locations[0]!.name;

    const builder = await getBuilder(uid);
    if (!builder) {
      return NextResponse.redirect(
        `${siteUrl}/dashboard?gbp=error&reason=builder_not_found`,
      );
    }

    const updates: Record<string, unknown> = {
      gbpAccessToken: encryptToken(accessToken),
      gbpRefreshToken: encryptToken(refreshToken),
      gbpLocationId: locationId,
    };

    // Fetch initial GBP stats before redirecting so dashboard has data on load
    try {
      const { stats, newAccessToken } = await fetchGBPStats(
        accessToken,
        refreshToken,
        locationId,
      );
      updates["gbpStats"] = stats;

      // If the token was refreshed during stats fetch, store the new one
      if (newAccessToken) {
        updates["gbpAccessToken"] = encryptToken(newAccessToken);
      }
    } catch (_err) {
      // Stats fetch failed — still save the connection, user can re-sync later
    }

    await updateBuilder(uid, updates);

    return NextResponse.redirect(`${siteUrl}/dashboard?gbp=connected`);
  } catch (err) {
    console.error("Failed to fetch GBP profile/locations:", err);
    return NextResponse.redirect(
      `${siteUrl}/dashboard?gbp=error&reason=fetch_failed`,
    );
  }
}
