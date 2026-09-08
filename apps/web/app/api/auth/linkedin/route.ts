import crypto from "crypto";

import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { authReturnPath } from "@/lib/authReturnPath";
import {
  LINKEDIN_RETURN_COOKIE,
  linkedinReturnCookieOptions,
} from "@/lib/linkedinReturnPath";
import { isResourceAccessRedirect } from "@/lib/resourceAccessRedirect";

function getLinkedInFallbackUrl(request: NextRequest) {
  const fallback = new URL("/signin", request.nextUrl.origin);
  fallback.searchParams.set("linkedin", "not_configured");
  const returnTo = authReturnPath(request.nextUrl.searchParams.get("redirect"));
  if (returnTo) {
    fallback.searchParams.set("redirect", returnTo);
  }

  const referer = request.headers.get("referer");
  if (!referer) {
    return fallback;
  }

  try {
    const refererUrl = new URL(referer);
    if (refererUrl.origin !== request.nextUrl.origin) {
      return fallback;
    }
    refererUrl.searchParams.set("linkedin", "not_configured");
    if (!refererUrl.hash && refererUrl.pathname === "/app/settings") {
      refererUrl.hash = "account";
    }
    return refererUrl;
  } catch {
    return fallback;
  }
}

/**
 * GET /api/auth/linkedin — Redirect to LinkedIn OAuth authorization page.
 *
 * Generates a CSRF state token, stores it in a short-lived cookie,
 * and redirects the user to LinkedIn's OpenID Connect authorization endpoint.
 */
export function GET(request: NextRequest) {
  const returnTo = authReturnPath(request.nextUrl.searchParams.get("redirect"));
  // LinkedIn onboarding creates a Builder. Resource management uses the
  // account-only email flow, including requests that bypass the sign-in UI.
  if (returnTo && isResourceAccessRedirect(returnTo)) {
    const signIn = new URL("/signin", request.nextUrl.origin);
    signIn.searchParams.set("redirect", returnTo);
    return NextResponse.redirect(signIn);
  }

  const clientId = process.env["LINKEDIN_CLIENT_ID"];
  if (!clientId) {
    return NextResponse.redirect(getLinkedInFallbackUrl(request));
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

  response.cookies.set(
    LINKEDIN_RETURN_COOKIE,
    returnTo ? `${state}:${returnTo}` : "",
    linkedinReturnCookieOptions(returnTo ? 600 : 0),
  );

  return response;
}
