import type { NextRequest } from "next/server";

import { exchangeGitHubCode } from "@/lib/http/oauthConnection";
import { oauthSiteUrl } from "@/lib/http/oauthConnection";
import { OAUTH_STATE_COOKIE, verifyOAuthState } from "@/lib/http/oauthState";
import { redirectResponse } from "@/lib/http/response";
import { projectImportEnabledFor } from "@/projectImport/http";
import { storeGitHubImportToken } from "@/projectImport/store";
import { logger } from "@/utils/logger";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * GET /api/github/callback/import
 * Finishes the project-import connect: trades the code for a token and keeps
 * it encrypted, the way the Linear connection keeps its token. The import
 * itself runs when /app/sources loads.
 */
export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const site = oauthSiteUrl();
  const back = (status: string) => {
    const response = redirectResponse(`${site}/app/sources?github=${status}`);
    response.cookies.delete(OAUTH_STATE_COOKIE.github);
    return response;
  };

  const verified = verifyOAuthState(
    url.searchParams.get("state"),
    request.cookies.get(OAUTH_STATE_COOKIE.github)?.value,
  );
  const code = url.searchParams.get("code");
  if (!verified || !code) {
    return back("error");
  }
  if (!(await projectImportEnabledFor(verified.uid))) {
    return back("not_enabled");
  }

  const clientId = process.env["GITHUB_CLIENT_ID"];
  const clientSecret = process.env["GITHUB_CLIENT_SECRET"];
  if (!clientId || !clientSecret) {
    return back("not_configured");
  }

  try {
    const data = await exchangeGitHubCode(code, clientId, clientSecret);
    if (!data) {
      return back("error");
    }
    await storeGitHubImportToken(
      verified.uid,
      data.access_token,
      data.scope ?? "",
    );
    return back("connected");
  } catch (error) {
    logger.error(
      "[project-import] GitHub token exchange failed",
      error instanceof Error ? error.name : "UnknownError",
    );
    return back("error");
  }
}
