import {
  oauthConnectionResponse,
  oauthRedirectUri,
} from "@/lib/http/oauthConnection";
import { buildJson } from "@/lib/http/response";
import { projectImportRequest } from "@/projectImport/http";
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
    return Promise.resolve(
      oauthConnectionResponse(request, {
        provider: "github",
        uid,
        returnTo: "/app/sources",
        endpoint: "https://github.com/login/oauth/authorize",
        parameters: {
          client_id: clientId,
          redirect_uri: oauthRedirectUri("github", true),
          scope: process.env["GITHUB_IMPORT_SCOPE"] || "repo read:org",
        },
        format: "json",
        private: true,
      }),
    );
  });
}

/** DELETE /api/project-import/github/connect: forget the token. */
export function DELETE(request: Request) {
  return projectImportRequest(request, async (uid) => {
    await clearGitHubImportToken(uid);
    return buildJson({ ok: true });
  });
}
