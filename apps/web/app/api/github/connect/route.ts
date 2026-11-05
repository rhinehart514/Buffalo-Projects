import { verifyBuilderSubject } from "@/lib/http/networkAuth";
import {
  oauthConnectionResponse,
  oauthRedirectUri,
} from "@/lib/http/oauthConnection";
import { sanitizeOAuthReturnPath } from "@/lib/http/oauthState";
import { jsonResponse } from "@/lib/http/response";

/**
 * GET /api/github/connect
 * Initiates GitHub OAuth flow. Redirects the user to GitHub's authorization page.
 */
export async function GET(request: Request) {
  const decoded = await verifyBuilderSubject(request, { requireBuilder: true });
  if (!decoded) {
    return jsonResponse({ error: "Unauthorized" }, { status: 401 });
  }

  const clientId = process.env["GITHUB_CLIENT_ID"];
  if (!clientId || !process.env["OAUTH_STATE_SECRET"]) {
    return jsonResponse(
      { error: "GitHub OAuth not configured" },
      { status: 503 },
    );
  }

  const redirectUri = oauthRedirectUri("github");

  // Where to land after the OAuth round-trip. Only same-origin relative paths
  // are allowed — never an absolute URL or protocol-relative `//host` — so the
  // callback can't be turned into an open redirect.
  const requestedReturn = new URL(request.url).searchParams.get("returnTo");
  const returnTo = sanitizeOAuthReturnPath(requestedReturn);
  if (requestedReturn && !returnTo) {
    return jsonResponse({ error: "Invalid return path" }, { status: 400 });
  }

  // Signed + nonce-bound state; the nonce is mirrored into an httpOnly cookie
  // and re-checked at the callback so the callback can trust the embedded uid.
  return oauthConnectionResponse(request, {
    provider: "github",
    uid: decoded.uid,
    ...(returnTo ? { returnTo } : {}),
    endpoint: "https://github.com/login/oauth/authorize",
    parameters: {
      client_id: clientId,
      redirect_uri: redirectUri,
      scope: "read:user",
    },
  });
}
