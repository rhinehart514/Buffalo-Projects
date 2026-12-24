import type { NextRequest } from "next/server";

import { githubRedirectUri } from "./signIn";

import { authReturnPath } from "@/lib/authReturnPath";
import {
  GITHUB_SIGN_IN_STATE_COOKIE,
  oauthCookieOptions,
  signSignInState,
} from "@/lib/http/oauthConnection";
import { redirectResponse } from "@/lib/http/response";
import { isResourceAccessRedirect } from "@/lib/resourceAccessRedirect";

/**
 * GET /api/auth/github?address=&redirect= — Continue with GitHub.
 *
 * Signs `redirect` and the pasted `address` into the OAuth state, binds it to
 * this browser with a nonce cookie, and sends the person to GitHub.
 */
export function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const returnTo = authReturnPath(searchParams.get("redirect"));
  // Claiming an Organization is an account without a Builder; GitHub makes one.
  if (returnTo && isResourceAccessRedirect(returnTo)) {
    const signIn = new URL("/signin", origin);
    signIn.searchParams.set("redirect", returnTo);
    return redirectResponse(signIn);
  }

  const clientId = process.env["GITHUB_CLIENT_ID"];
  if (!clientId || !process.env["OAUTH_STATE_SECRET"]) {
    const signIn = new URL("/signin", origin);
    signIn.searchParams.set("error", "github_not_configured");
    if (returnTo) {
      signIn.searchParams.set("redirect", returnTo);
    }
    return redirectResponse(signIn);
  }

  const address = searchParams.get("address")?.trim();
  const { state, nonce } = signSignInState({
    returnTo: returnTo || undefined,
    address: address || undefined,
  });
  const authorize = new URL("https://github.com/login/oauth/authorize");
  authorize.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: githubRedirectUri(),
    // Public profile plus the verified primary email, to find an account made
    // with the same address. Never repository access.
    scope: "read:user user:email",
    allow_signup: "true",
    state,
  }).toString();

  const response = redirectResponse(authorize);
  response.headers.set("Cache-Control", "no-store");
  response.cookies.set(
    GITHUB_SIGN_IN_STATE_COOKIE,
    nonce,
    oauthCookieOptions(),
  );
  return response;
}
