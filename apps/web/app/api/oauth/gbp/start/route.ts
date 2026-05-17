import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { issueOAuthState } from "@/lib/oauthState";
import { getSiteUrl } from "@/utils/env";

/**
 * Scopes for Google Business Profile API.
 * - business.manage: read/write access to business information and reviews
 */
const SCOPES = [
  "https://www.googleapis.com/auth/business.manage",
  "openid",
  "email",
];

/**
 * GET /api/oauth/gbp/start - Begin Google Business Profile OAuth flow.
 */
export async function GET(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json(
      { error: "Unauthorized", code: "AUTH_REQUIRED" },
      { status: 401 },
    );
  }

  const clientId = process.env["GOOGLE_GBP_CLIENT_ID"];
  if (!clientId) {
    return NextResponse.json(
      { error: "GBP OAuth not configured", code: "GBP_NOT_CONFIGURED" },
      { status: 500 },
    );
  }

  const state = issueOAuthState(decoded.uid, "gbp");
  const redirectUri = `${getSiteUrl()}/api/oauth/gbp/callback`;

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: SCOPES.join(" "),
    access_type: "offline",
    prompt: "consent",
    state,
  });

  const url = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
  if (request.headers.get("accept")?.includes("application/json")) {
    return NextResponse.json({ url });
  }
  return NextResponse.redirect(url);
}
