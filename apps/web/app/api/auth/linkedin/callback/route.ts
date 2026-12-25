import type { NextRequest } from "next/server";

import { handOffToken } from "../../handoff";
import {
  completeLinkedInSignIn,
  LINKEDIN_STATE_COOKIE,
  LinkedInSignInRefused,
  readLinkedInIdentity,
} from "../signIn";

import { oauthCookieOptions } from "@/lib/http/oauthConnection";
import { redirectResponse } from "@/lib/http/response";
import {
  LINKEDIN_RETURN_COOKIE,
  linkedinReturnCookieOptions,
  linkedinReturnPath,
} from "@/lib/linkedinReturnPath";
import { signInErrorPath, type SignInErrorCode } from "@/lib/signInErrors";
import { oauthSiteUrl } from "@/lib/siteOrigin";
import { logger } from "@/utils/logger";

function failed(code: SignInErrorCode) {
  return redirectResponse(`${oauthSiteUrl()}${signInErrorPath(code)}`);
}

/**
 * GET /api/auth/linkedin/callback — LinkedIn's return.
 *
 *  1. The state must be the one this browser started with
 *  2. Trade the code and read the profile and verified email
 *  3. Find the account LinkedIn already opened, or create one
 *  4. Hand the custom token over through a short-lived HTTP-only cookie
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = request.nextUrl;
    // LinkedIn returned an error (the person said no, etc.)
    if (searchParams.get("error")) {
      return failed("linkedin_denied");
    }
    const code = searchParams.get("code");
    const state = searchParams.get("state");
    if (!code || !state) {
      return failed("linkedin_missing_code");
    }
    if (request.cookies.get(LINKEDIN_STATE_COOKIE)?.value !== state) {
      return failed("linkedin_invalid_state");
    }

    const identity = await readLinkedInIdentity({
      code,
      clientId: process.env["LINKEDIN_CLIENT_ID"]!,
      clientSecret: process.env["LINKEDIN_CLIENT_SECRET"]!,
    });
    const { customToken } = await completeLinkedInSignIn(identity);

    const completion = new URL("/linkedin-complete", oauthSiteUrl());
    const returnTo = linkedinReturnPath(
      request.cookies.get(LINKEDIN_RETURN_COOKIE)?.value,
      state,
    );
    if (returnTo) {
      completion.searchParams.set("redirect", returnTo);
    }
    const response = handOffToken("linkedin", completion, customToken);
    response.cookies.set(
      LINKEDIN_RETURN_COOKIE,
      "",
      linkedinReturnCookieOptions(0),
    );
    response.cookies.set(LINKEDIN_STATE_COOKIE, "", oauthCookieOptions(0));
    return response;
  } catch (error) {
    logger.error("LinkedIn OAuth error:", error);
    return failed(
      error instanceof LinkedInSignInRefused
        ? `linkedin_${error.reason}`
        : "linkedin_failed",
    );
  }
}
