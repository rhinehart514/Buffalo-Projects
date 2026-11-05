import { verifyBuilderSubject } from "@/lib/http/networkAuth";
import {
  oauthConnectionResponse,
  oauthRedirectUri,
} from "@/lib/http/oauthConnection";
import { sanitizeOAuthReturnPath } from "@/lib/http/oauthState";
import { jsonResponse } from "@/lib/http/response";
import {
  clearLinearCredentials,
  deleteLinearWebhook,
  getLinearCredentials,
  openLinearAccessToken,
} from "@/services/linearService";

/**
 * GET /api/linear/connect
 * Initiates Linear OAuth. Mirrors /api/github/connect: signs uid + return
 * path into `state`, binds it to an httpOnly nonce cookie, and redirects to
 * Linear's consent screen. We request `read` (to read issues) and `write`
 * (to auto-register the webhook on connect).
 */
export async function GET(request: Request) {
  const decoded = await verifyBuilderSubject(request, { requireBuilder: true });
  if (!decoded) {
    return jsonResponse({ error: "Unauthorized" }, { status: 401 });
  }

  // Status read for the settings card.
  if (new URL(request.url).searchParams.get("action") === "status") {
    const creds = await getLinearCredentials(decoded.uid);
    return jsonResponse({
      connected: Boolean(creds),
      workspaceName: creds?.linearWorkspaceName ?? null,
      webhookRegistered: Boolean(creds?.linearWebhookId),
      configured: Boolean(process.env["LINEAR_CLIENT_ID"]),
    });
  }

  const clientId = process.env["LINEAR_CLIENT_ID"];
  if (!clientId || !process.env["OAUTH_STATE_SECRET"]) {
    return jsonResponse(
      { error: "Linear OAuth not configured" },
      { status: 503 },
    );
  }

  const redirectUri = oauthRedirectUri("linear");

  const requestedReturn = new URL(request.url).searchParams.get("returnTo");
  const returnTo = sanitizeOAuthReturnPath(requestedReturn);
  if (requestedReturn && !returnTo) {
    return jsonResponse({ error: "Invalid return path" }, { status: 400 });
  }

  return oauthConnectionResponse(request, {
    provider: "linear",
    uid: decoded.uid,
    ...(returnTo ? { returnTo } : {}),
    endpoint: "https://linear.app/oauth/authorize",
    parameters: {
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: "code",
      scope: "read,write",
    },
  });
}

/**
 * DELETE /api/linear/connect
 * Disconnect Linear: deletes the auto-registered webhook (best-effort) and
 * clears the stored token + metadata.
 */
export async function DELETE(request: Request) {
  const decoded = await verifyBuilderSubject(request, { requireBuilder: true });
  if (!decoded) {
    return jsonResponse({ error: "Unauthorized" }, { status: 401 });
  }
  const creds = await getLinearCredentials(decoded.uid);
  if (creds?.linearWebhookId) {
    const token = openLinearAccessToken(creds);
    if (token) {
      await deleteLinearWebhook(token, creds.linearWebhookId).catch(() => {
        // Best-effort — a leftover webhook on Linear's side is harmless; our
        // webhook handler ignores deliveries it can't resolve to a builder.
      });
    }
  }
  await clearLinearCredentials(decoded.uid);
  return jsonResponse({ ok: true });
}
