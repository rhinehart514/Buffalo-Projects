import { NextResponse } from "next/server";

import {
  OAUTH_STATE_COOKIE,
  OAUTH_STATE_MAX_AGE_MS,
  signOAuthState,
} from "@/lib/oauthState";
import { buildJson, projectImportRequest } from "@/projectImport/http";
import { clearGitHubImportToken } from "@/projectImport/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * GET /api/project-import/github/connect
 *
 * Separate from profile sign-in (/api/github/connect, read:user) because the
 * import needs private repositories, deploys and commits. A classic OAuth app
 * can't grant that read-only: `repo` also permits writes, which this code never
 * makes. A read-only GitHub App replaces this once one is registered; set
 * GITHUB_IMPORT_SCOPE to narrow it meanwhile (e.g. "public_repo").
 */
export function GET(request: Request) {
  return projectImportRequest(request, (uid) => {
    const clientId = process.env["GITHUB_CLIENT_ID"];
    if (!clientId || !process.env["OAUTH_STATE_SECRET"]) {
      return Promise.resolve(
        buildJson({ error: "GitHub isn't configured here" }, 503),
      );
    }
    const site = process.env["NEXT_PUBLIC_SITE_URL"] || "http://localhost:3000";
    // GitHub accepts a redirect_uri below the registered callback path.
    const redirectUri = `${process.env["GITHUB_REDIRECT_URI"] || `${site}/api/github/callback`}/import`;
    const { state, nonce } = signOAuthState({ uid, returnTo: "/app/import" });
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      scope: process.env["GITHUB_IMPORT_SCOPE"] || "repo read:org",
      state,
    });
    const response = NextResponse.json({
      url: `https://github.com/login/oauth/authorize?${params.toString()}`,
    });
    response.cookies.set(OAUTH_STATE_COOKIE.github, nonce, {
      path: "/",
      maxAge: OAUTH_STATE_MAX_AGE_MS / 1000,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      httpOnly: true,
    });
    response.headers.set("Cache-Control", "private, no-store");
    return Promise.resolve(response);
  });
}

/** DELETE /api/project-import/github/connect: forget the token. */
export function DELETE(request: Request) {
  return projectImportRequest(request, async (uid) => {
    await clearGitHubImportToken(uid);
    return buildJson({ ok: true });
  });
}
