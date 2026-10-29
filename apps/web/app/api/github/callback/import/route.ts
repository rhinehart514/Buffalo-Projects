import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { z } from "zod";

import { OAUTH_STATE_COOKIE, verifyOAuthState } from "@/lib/oauthState";
import { projectImportEnabledFor } from "@/projectImport/http";
import { storeGitHubImportToken } from "@/projectImport/store";
import { logger } from "@/utils/logger";

const tokenResponseSchema = z.object({
  access_token: z.string().min(1),
  scope: z.string().optional(),
});

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * GET /api/github/callback/import
 * Finishes the project-import connect: trades the code for a token and keeps
 * it encrypted, the way the Linear connection keeps its token. The import
 * itself runs when /app/import loads.
 */
export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const site = process.env["NEXT_PUBLIC_SITE_URL"] || "http://localhost:3000";
  const back = (status: string) => {
    const response = NextResponse.redirect(
      `${site}/app/import?github=${status}`,
    );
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
    const response = await fetch(
      "https://github.com/login/oauth/access_token",
      {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          client_id: clientId,
          client_secret: clientSecret,
          code,
        }),
        signal: AbortSignal.timeout(10_000),
      },
    );
    const parsed = tokenResponseSchema.safeParse(await response.json());
    if (!response.ok || !parsed.success) {
      return back("error");
    }
    const data = parsed.data;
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
