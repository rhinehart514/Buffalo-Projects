import crypto from "crypto";

import { NextResponse } from "next/server";

/**
 * GET /api/auth/linkedin — Redirect to LinkedIn OAuth authorization page.
 *
 * Generates a CSRF state token, stores it in a short-lived cookie,
 * and redirects the user to LinkedIn's OpenID Connect authorization endpoint.
 */
export function GET() {
  const clientId = process.env["LINKEDIN_CLIENT_ID"];
  if (!clientId) {
    return NextResponse.json(
      { error: "LinkedIn integration is not configured" },
      { status: 500 },
    );
  }

  const siteUrl =
    process.env["NEXT_PUBLIC_SITE_URL"] || "http://localhost:3000";
  const redirectUri = `${siteUrl}/api/auth/linkedin/callback`;

  // CSRF protection: random state token verified in callback
  const state = crypto.randomBytes(16).toString("hex");

  const params = new URLSearchParams({
    response_type: "code",
    client_id: clientId,
    redirect_uri: redirectUri,
    scope: "openid profile email",
    state,
  });

  const response = NextResponse.redirect(
    `https://www.linkedin.com/oauth/v2/authorization?${params.toString()}`,
  );

  // Store state in a short-lived, httpOnly cookie for CSRF verification
  response.cookies.set("linkedin_oauth_state", state, {
    path: "/",
    maxAge: 600, // 10 minutes
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });

  return response;
}
