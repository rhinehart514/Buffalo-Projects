import type { NextRequest } from "next/server";

import {
  completeGitHubSignIn,
  GITHUB_HANDOFF_COOKIE,
  GitHubSignInRefused,
  githubHandoffCookieOptions,
  readGitHubIdentity,
} from "../../../auth/github/signIn";

import {
  exchangeGitHubCode,
  GITHUB_SIGN_IN_STATE_COOKIE,
  oauthCookieOptions,
  verifySignInState,
} from "@/lib/http/oauthConnection";
import { redirectResponse } from "@/lib/http/response";
import { oauthSiteUrl } from "@/lib/siteOrigin";
import { logger } from "@/utils/logger";

function failed(reason: string) {
  const response = redirectResponse(
    new URL(`/signin?error=github_${reason}`, oauthSiteUrl()),
  );
  response.cookies.set(GITHUB_SIGN_IN_STATE_COOKIE, "", oauthCookieOptions(0));
  return response;
}

/**
 * GET /api/github/callback/signin — the GitHub door's return. It sits under
 * the OAuth app's registered callback (/api/github/callback), since GitHub
 * accepts any redirect below it and nothing else.
 *
 *  1. Verify the signed, nonce-bound state (returnTo and the pasted address)
 *  2. Exchange the code, read the profile and verified primary email
 *  3. Find, bind or create the account and its public Builder
 *  4. Read what GitHub shows into the Builder's Projects (private)
 *  5. Hand the custom token over through a short-lived HTTP-only cookie
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  if (searchParams.get("error")) {
    return failed("denied");
  }
  const code = searchParams.get("code");
  const state = verifySignInState(
    searchParams.get("state"),
    request.cookies.get(GITHUB_SIGN_IN_STATE_COOKIE)?.value,
  );
  if (!state) {
    return failed("invalid_state");
  }
  if (!code) {
    return failed("missing_code");
  }

  const clientId = process.env["GITHUB_CLIENT_ID"];
  const clientSecret = process.env["GITHUB_CLIENT_SECRET"];
  if (!clientId || !clientSecret) {
    return failed("not_configured");
  }

  try {
    const token = await exchangeGitHubCode(code, clientId, clientSecret);
    if (!token) {
      return failed("token_failed");
    }
    const identity = await readGitHubIdentity(token.access_token);
    const { customToken } = await completeGitHubSignIn(
      identity,
      state.address,
      new Date(),
    );

    const completion = new URL("/github-complete", oauthSiteUrl());
    completion.searchParams.set(
      "redirect",
      // No way back named: your projects, straight on the canvas.
      state.returnTo ?? "/projects",
    );
    const response = redirectResponse(completion);
    response.headers.set("Cache-Control", "no-store");
    response.cookies.set(
      GITHUB_HANDOFF_COOKIE,
      customToken,
      githubHandoffCookieOptions(60),
    );
    response.cookies.set(
      GITHUB_SIGN_IN_STATE_COOKIE,
      "",
      oauthCookieOptions(0),
    );
    return response;
  } catch (error) {
    if (error instanceof GitHubSignInRefused) {
      return failed(error.reason);
    }
    logger.error("GitHub sign-in failed:", error);
    return failed("failed");
  }
}
