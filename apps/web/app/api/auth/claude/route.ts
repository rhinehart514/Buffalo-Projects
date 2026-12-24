import type { NextRequest } from "next/server";

import {
  CLAUDE_AUTHORIZE_URL,
  CLAUDE_SIGN_IN_STATE_COOKIE,
  claudeRedirectUri,
  newOidcNonce,
  newPkce,
} from "./signIn";

import { authReturnPath } from "@/lib/authReturnPath";
import { claudeSignInConfig } from "@/lib/claudeDoor";
import {
  oauthCookieOptions,
  signSignInState,
} from "@/lib/http/oauthConnection";
import { redirectResponse } from "@/lib/http/response";
import { isResourceAccessRedirect } from "@/lib/resourceAccessRedirect";
import { signInErrorPath } from "@/lib/signInErrors";

/**
 * GET /api/auth/claude?redirect= — Continue with Claude.
 *
 * A fresh sign-in request of our own (nothing from Claude's connector request
 * is reused): signed state, PKCE and an OIDC nonce, bound to this browser by
 * one cookie, then off to auth.claude.com.
 */
export function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const returnTo = authReturnPath(searchParams.get("redirect"));
  const config = claudeSignInConfig();
  if (!config) {
    return redirectResponse(
      new URL(signInErrorPath("claude_not_configured", returnTo), origin),
    );
  }
  // Claiming an Organization is an account without a Builder; Claude makes one.
  if (returnTo && isResourceAccessRedirect(returnTo)) {
    const signIn = new URL("/signin", origin);
    signIn.searchParams.set("redirect", returnTo);
    return redirectResponse(signIn);
  }

  const { state, nonce } = signSignInState({ returnTo: returnTo || undefined });
  const pkce = newPkce();
  const oidcNonce = newOidcNonce();
  const authorize = new URL(CLAUDE_AUTHORIZE_URL);
  authorize.search = new URLSearchParams({
    response_type: "code",
    client_id: config.clientId,
    redirect_uri: claudeRedirectUri(),
    // Never offline_access: a new grant with it can end a refresh token
    // elsewhere, and the door needs only who you are.
    scope: "openid email profile",
    state,
    nonce: oidcNonce,
    code_challenge: pkce.challenge,
    code_challenge_method: "S256",
  }).toString();

  const response = redirectResponse(authorize);
  response.headers.set("Cache-Control", "no-store");
  // Lax so it survives the top-level return from auth.claude.com.
  response.cookies.set(
    CLAUDE_SIGN_IN_STATE_COOKIE,
    [nonce, pkce.verifier, oidcNonce].join("."),
    oauthCookieOptions(),
  );
  return response;
}
