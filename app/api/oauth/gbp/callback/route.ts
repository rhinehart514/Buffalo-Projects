import { NextResponse } from "next/server";

import { verifyOAuthState } from "@/lib/oauthState";
import { upsertEvidenceSource } from "@/services/evidenceSourceService";
import { adminDb } from "@/services/firebaseAdmin";
import { capture } from "@/services/observabilityService";
import { getSiteUrl } from "@/utils/env";
import { logger } from "@/utils/logger";

/**
 * GET /api/oauth/gbp/callback - Exchange code for tokens, store on builder.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state") ?? "";
  const error = url.searchParams.get("error");

  if (error) {
    logger.error("GBP OAuth error from Google", { error });
    return NextResponse.redirect(
      `${getSiteUrl()}/dashboard/integrations?error=gbp_denied`,
    );
  }

  const verified = verifyOAuthState(state, "gbp");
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

  const clientId = process.env["GOOGLE_GBP_CLIENT_ID"];
  const clientSecret = process.env["GOOGLE_GBP_CLIENT_SECRET"];
  if (!clientId || !clientSecret) {
    return NextResponse.json(
      { error: "GBP OAuth not configured", code: "GBP_NOT_CONFIGURED" },
      { status: 500 },
    );
  }

  try {
    // Exchange code for tokens
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        grant_type: "authorization_code",
        redirect_uri: `${getSiteUrl()}/api/oauth/gbp/callback`,
      }),
    });

    if (!tokenRes.ok) {
      const text = await tokenRes.text();
      logger.error("GBP token exchange failed", {
        status: tokenRes.status,
        body: text,
      });
      return NextResponse.json(
        {
          error: "GBP token exchange failed",
          code: "EVIDENCE_OAUTH_EXCHANGE_FAILED",
        },
        { status: 502 },
      );
    }

    const tokenPayload = (await tokenRes.json()) as {
      access_token: string;
      refresh_token?: string;
      expires_in?: number;
    };

    // Fetch account info to get the account/location ID
    const accountsRes = await fetch(
      "https://mybusinessaccountmanagement.googleapis.com/v1/accounts",
      {
        headers: { Authorization: `Bearer ${tokenPayload.access_token}` },
      },
    );

    if (!accountsRes.ok) {
      const text = await accountsRes.text();
      logger.error("GBP accounts fetch failed", {
        status: accountsRes.status,
        body: text,
      });
      return NextResponse.json(
        { error: "Failed to fetch GBP accounts", code: "GBP_ACCOUNTS_FAILED" },
        { status: 502 },
      );
    }

    const accountsData = (await accountsRes.json()) as {
      accounts?: Array<{ name: string; accountName?: string }>;
    };

    const account = accountsData.accounts?.[0];
    if (!account) {
      return NextResponse.redirect(
        `${getSiteUrl()}/dashboard/integrations?error=gbp_no_account`,
      );
    }

    // Get the first location for this account
    const locationsRes = await fetch(
      `https://mybusinessbusinessinformation.googleapis.com/v1/${account.name}/locations?readMask=name,title,storefrontAddress,phoneNumbers,websiteUri`,
      {
        headers: { Authorization: `Bearer ${tokenPayload.access_token}` },
      },
    );

    let locationId = account.name; // fallback to account if no locations
    let businessName = account.accountName ?? "Business";

    if (locationsRes.ok) {
      const locationsData = (await locationsRes.json()) as {
        locations?: Array<{ name: string; title?: string }>;
      };
      if (locationsData.locations?.[0]) {
        locationId = locationsData.locations[0].name;
        businessName = locationsData.locations[0].title ?? businessName;
      }
    }

    // Calculate token expiry
    const expiresAt = tokenPayload.expires_in
      ? new Date(Date.now() + tokenPayload.expires_in * 1000)
      : undefined;

    // Store in EvidenceSource
    await upsertEvidenceSource({
      builderId: verified.uid,
      provider: "gbp",
      externalId: locationId,
      externalHandle: businessName,
      accessToken: tokenPayload.access_token,
      ...(tokenPayload.refresh_token
        ? { refreshToken: tokenPayload.refresh_token }
        : {}),
      ...(expiresAt ? { tokenExpiresAt: expiresAt } : {}),
      scopes: ["business.manage"],
      status: "connected",
    });

    // Also store location ID on builder doc for quick access
    await adminDb.collection("builders").doc(verified.uid).update({
      gbpLocationId: locationId,
    });

    void capture({
      event: "evidence.source.connected",
      distinctId: verified.uid,
      properties: { provider: "gbp", businessName },
    });

    return NextResponse.redirect(
      `${getSiteUrl()}/dashboard/integrations?connected=gbp`,
    );
  } catch (err) {
    logger.error("GBP OAuth callback error", err);
    return NextResponse.json(
      { error: "Unexpected failure", code: "EVIDENCE_OAUTH_EXCHANGE_FAILED" },
      { status: 500 },
    );
  }
}
