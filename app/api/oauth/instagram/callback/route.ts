import { NextResponse } from "next/server";

import { verifyOAuthState } from "@/lib/oauthState";
import { upsertEvidenceSource } from "@/services/evidenceSourceService";
import { capture } from "@/services/observabilityService";
import { getSiteUrl } from "@/utils/env";
import { logger } from "@/utils/logger";

/**
 * GET /api/oauth/instagram/callback
 * 1) exchange code → short-lived user token
 * 2) swap short → long-lived token (60d)
 * 3) find the user's Instagram Business Account id
 * 4) store encrypted on evidenceSources/instagram
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state") ?? "";
  const verified = verifyOAuthState(state, "instagram");
  if (!verified) {
    return NextResponse.json(
      { error: "Bad OAuth state", code: "EVIDENCE_OAUTH_STATE_INVALID" },
      { status: 400 },
    );
  }
  if (!code) {
    return NextResponse.json(
      { error: "Missing code", code: "EVIDENCE_OAUTH_BAD_CALLBACK" },
      { status: 400 },
    );
  }
  const appId = process.env["META_APP_ID"];
  const appSecret = process.env["META_APP_SECRET"];
  if (!appId || !appSecret) {
    return NextResponse.json(
      {
        error: "Instagram OAuth not configured",
        code: "INSTAGRAM_NOT_CONFIGURED",
      },
      { status: 500 },
    );
  }

  const redirectUri = `${getSiteUrl()}/api/oauth/instagram/callback`;

  try {
    // 1. short-lived token
    const shortRes = await fetch(
      `https://graph.facebook.com/v20.0/oauth/access_token?client_id=${appId}&redirect_uri=${encodeURIComponent(redirectUri)}&client_secret=${appSecret}&code=${encodeURIComponent(code)}`,
    );
    if (!shortRes.ok) {
      const text = await shortRes.text();
      logger.error("instagram short token exchange failed", { text });
      return NextResponse.json(
        {
          error: "Instagram token exchange failed",
          code: "EVIDENCE_OAUTH_EXCHANGE_FAILED",
        },
        { status: 502 },
      );
    }
    const shortJson = (await shortRes.json()) as { access_token: string };

    // 2. long-lived token swap
    const longRes = await fetch(
      `https://graph.facebook.com/v20.0/oauth/access_token?grant_type=fb_exchange_token&client_id=${appId}&client_secret=${appSecret}&fb_exchange_token=${encodeURIComponent(shortJson.access_token)}`,
    );
    const longJson = (await longRes.json()) as {
      access_token: string;
      expires_in?: number; // seconds, ~5184000 (60 days)
    };

    // 3. find IG business account
    const meRes = await fetch(
      `https://graph.facebook.com/v20.0/me/accounts?access_token=${encodeURIComponent(longJson.access_token)}`,
    );
    const meJson = (await meRes.json()) as {
      data: Array<{ id: string; access_token: string; name: string }>;
    };
    if (!meJson.data?.length) {
      return NextResponse.json(
        {
          error: "No Facebook pages found for user",
          code: "INSTAGRAM_NO_PAGE",
        },
        { status: 400 },
      );
    }
    const page = meJson.data[0]!;
    const igRes = await fetch(
      `https://graph.facebook.com/v20.0/${page.id}?fields=instagram_business_account&access_token=${encodeURIComponent(page.access_token)}`,
    );
    const igJson = (await igRes.json()) as {
      instagram_business_account?: { id: string };
    };
    const igId = igJson.instagram_business_account?.id;
    if (!igId) {
      return NextResponse.json(
        {
          error: "Instagram Business Account not found",
          code: "INSTAGRAM_NO_BUSINESS_ACCOUNT",
        },
        { status: 400 },
      );
    }

    const expiresAt = longJson.expires_in
      ? new Date(Date.now() + longJson.expires_in * 1000)
      : new Date(Date.now() + 60 * 24 * 3600 * 1000);

    await upsertEvidenceSource({
      builderId: verified.uid,
      provider: "instagram",
      externalId: igId,
      externalHandle: page.name,
      accessToken: page.access_token,
      tokenExpiresAt: expiresAt,
      scopes: [
        "instagram_basic",
        "instagram_manage_insights",
        "pages_show_list",
        "pages_read_engagement",
      ],
      status: "connected",
    });

    void capture({
      event: "evidence.source.connected",
      distinctId: verified.uid,
      properties: { provider: "instagram" },
    });

    return NextResponse.redirect(
      `${getSiteUrl()}/dashboard/evidence?connected=instagram`,
    );
  } catch (err) {
    logger.error("instagram oauth callback error", err);
    return NextResponse.json(
      { error: "Unexpected failure", code: "EVIDENCE_OAUTH_EXCHANGE_FAILED" },
      { status: 500 },
    );
  }
}
