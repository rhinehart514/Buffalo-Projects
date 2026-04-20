import { NextResponse } from "next/server";

import { verifyOAuthState } from "@/lib/oauthState";
import { upsertEvidenceSource } from "@/services/evidenceSourceService";
import { capture } from "@/services/observabilityService";
import { getSiteUrl } from "@/utils/env";
import { logger } from "@/utils/logger";

function tokenUrl(): string {
  const env = process.env["SQUARE_ENV"] ?? "production";
  return env === "sandbox"
    ? "https://connect.squareupsandbox.com/oauth2/token"
    : "https://connect.squareup.com/oauth2/token";
}

/**
 * GET /api/oauth/square/callback — exchange code for tokens, store on builder.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state") ?? "";
  const verified = verifyOAuthState(state, "square");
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

  const appId = process.env["SQUARE_APP_ID"];
  const appSecret = process.env["SQUARE_APP_SECRET"];
  if (!appId || !appSecret) {
    return NextResponse.json(
      { error: "Square OAuth not configured", code: "SQUARE_NOT_CONFIGURED" },
      { status: 500 },
    );
  }

  try {
    const res = await fetch(tokenUrl(), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Square-Version": "2024-07-17",
      },
      body: JSON.stringify({
        client_id: appId,
        client_secret: appSecret,
        code,
        grant_type: "authorization_code",
        redirect_uri: `${getSiteUrl()}/api/oauth/square/callback`,
      }),
    });
    if (!res.ok) {
      const text = await res.text();
      logger.error("square token exchange failed", {
        status: res.status,
        body: text,
      });
      return NextResponse.json(
        {
          error: "Square token exchange failed",
          code: "EVIDENCE_OAUTH_EXCHANGE_FAILED",
        },
        { status: 502 },
      );
    }
    const payload = (await res.json()) as {
      access_token: string;
      refresh_token?: string;
      expires_at?: string;
      merchant_id: string;
    };

    await upsertEvidenceSource({
      builderId: verified.uid,
      provider: "square",
      externalId: payload.merchant_id,
      accessToken: payload.access_token,
      ...(payload.refresh_token ? { refreshToken: payload.refresh_token } : {}),
      ...(payload.expires_at
        ? { tokenExpiresAt: new Date(payload.expires_at) }
        : {}),
      scopes: [
        "MERCHANT_PROFILE_READ",
        "ORDERS_READ",
        "ITEMS_READ",
        "PAYMENTS_READ",
      ],
      status: "connected",
    });

    void capture({
      event: "evidence.source.connected",
      distinctId: verified.uid,
      properties: { provider: "square" },
    });

    return NextResponse.redirect(
      `${getSiteUrl()}/dashboard/evidence?connected=square`,
    );
  } catch (err) {
    logger.error("square oauth callback error", err);
    return NextResponse.json(
      { error: "Unexpected failure", code: "EVIDENCE_OAUTH_EXCHANGE_FAILED" },
      { status: 500 },
    );
  }
}
