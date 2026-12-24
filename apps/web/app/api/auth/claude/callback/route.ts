import type { NextRequest } from "next/server";

import { handOffToken } from "../../handoff";
import {
  CLAUDE_ISSUER,
  CLAUDE_SIGN_IN_STATE_COOKIE,
  ClaudeSignInRefused,
  completeClaudeSignIn,
  exchangeClaudeCode,
  verifyClaudeIdToken,
} from "../signIn";

import { claudeSignInConfig } from "@/lib/claudeDoor";
import {
  oauthCookieOptions,
  verifySignInState,
} from "@/lib/http/oauthConnection";
import { redirectResponse } from "@/lib/http/response";
import { PROJECTS_PATH } from "@/lib/pagePaths";
import { signInErrorPath, type SignInErrorReason } from "@/lib/signInErrors";
import { oauthSiteUrl } from "@/lib/siteOrigin";
import { logger } from "@/utils/logger";

function failed(reason: SignInErrorReason<"claude">, returnTo?: string) {
  // Back to the same sign-in, so the person can try again or pick another way.
  const response = redirectResponse(
    new URL(signInErrorPath(`claude_${reason}`, returnTo), oauthSiteUrl()),
  );
  response.cookies.set(CLAUDE_SIGN_IN_STATE_COOKIE, "", oauthCookieOptions(0));
  return response;
}

/**
 * GET /api/auth/claude/callback — Claude's return.
 *
 *  1. The state must be ours and this browser's, and `iss` Claude's issuer;
 *     anything else lands on our own error, never back at a connector
 *  2. Trade the code (PKCE) for the ID token and check it
 *  3. Find, bind or create the account and its private Builder
 *  4. Hand the custom token over through a short-lived HTTP-only cookie
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const [cookieNonce, verifier, oidcNonce] = (
    request.cookies.get(CLAUDE_SIGN_IN_STATE_COOKIE)?.value ?? ""
  ).split(".");
  const state = verifySignInState(searchParams.get("state"), cookieNonce);
  if (!state || !verifier || !oidcNonce) {
    return failed("invalid_state");
  }
  if (searchParams.get("error")) {
    // access_denied also means "can't approve" (not a test user yet), so the
    // person is offered every other way in rather than sent back.
    return failed("denied", state.returnTo);
  }
  if (searchParams.get("iss") !== CLAUDE_ISSUER) {
    return failed("invalid_state");
  }
  const code = searchParams.get("code");
  if (!code) {
    return failed("failed", state.returnTo);
  }
  const config = claudeSignInConfig();
  if (!config) {
    return failed("not_configured", state.returnTo);
  }

  try {
    const idToken = await exchangeClaudeCode({ code, verifier, ...config });
    const identity = await verifyClaudeIdToken(idToken, {
      clientId: config.clientId,
      nonce: oidcNonce,
      now: new Date(),
    });
    const { customToken } = await completeClaudeSignIn(identity);

    const completion = new URL("/claude-complete", oauthSiteUrl());
    completion.searchParams.set("redirect", state.returnTo ?? PROJECTS_PATH);
    const response = handOffToken("claude", completion, customToken);
    response.cookies.set(
      CLAUDE_SIGN_IN_STATE_COOKIE,
      "",
      oauthCookieOptions(0),
    );
    return response;
  } catch (error) {
    if (error instanceof ClaudeSignInRefused) {
      return failed(error.reason, state.returnTo);
    }
    logger.error("Claude sign-in failed:", error);
    return failed("failed", state.returnTo);
  }
}
