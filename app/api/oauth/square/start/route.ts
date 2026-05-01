import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { issueOAuthState } from "@/lib/oauthState";
import { getSiteUrl } from "@/utils/env";

const SCOPES = [
  "MERCHANT_PROFILE_READ",
  "ORDERS_READ",
  "ITEMS_READ",
  "PAYMENTS_READ",
];

function authorizeUrl(): string {
  const env = process.env["SQUARE_ENV"] ?? "production";
  return env === "sandbox"
    ? "https://connect.squareupsandbox.com/oauth2/authorize"
    : "https://connect.squareup.com/oauth2/authorize";
}

/**
 * GET /api/oauth/square/start — begin Square OAuth.
 */
export async function GET(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json(
      { error: "Unauthorized", code: "AUTH_REQUIRED" },
      { status: 401 },
    );
  }
  const appId = process.env["SQUARE_APP_ID"];
  if (!appId) {
    return NextResponse.json(
      { error: "Square OAuth not configured", code: "SQUARE_NOT_CONFIGURED" },
      { status: 500 },
    );
  }
  const state = issueOAuthState(decoded.uid, "square");
  const redirectUri = `${getSiteUrl()}/api/oauth/square/callback`;
  const params = new URLSearchParams({
    client_id: appId,
    scope: SCOPES.join(" "),
    session: "false",
    state,
    redirect_uri: redirectUri,
  });
  const url = `${authorizeUrl()}?${params.toString()}`;
  if (request.headers.get("accept")?.includes("application/json")) {
    return NextResponse.json({ url });
  }
  return NextResponse.redirect(url);
}
