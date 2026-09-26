import { NextResponse } from "next/server";

import { verifyBuilderSubject } from "@/lib/networkAuth";
import {
  OAUTH_STATE_COOKIE,
  OAUTH_STATE_MAX_AGE_MS,
  sanitizeOAuthReturnPath,
  signOAuthState,
} from "@/lib/oauthState";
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
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Status read for the settings card.
  if (new URL(request.url).searchParams.get("action") === "status") {
    const creds = await getLinearCredentials(decoded.uid);
    return NextResponse.json({
      connected: Boolean(creds),
      workspaceName: creds?.linearWorkspaceName ?? null,
      webhookRegistered: Boolean(creds?.linearWebhookId),
      configured: Boolean(process.env["LINEAR_CLIENT_ID"]),
    });
  }

  const clientId = process.env["LINEAR_CLIENT_ID"];
  if (!clientId || !process.env["OAUTH_STATE_SECRET"]) {
    return NextResponse.json(
      { error: "Linear OAuth not configured" },
      { status: 503 },
    );
  }

  const redirectUri =
    process.env["LINEAR_REDIRECT_URI"] ||
    `${process.env["NEXT_PUBLIC_SITE_URL"] || "http://localhost:3000"}/api/linear/callback`;

  const requestedReturn = new URL(request.url).searchParams.get("returnTo");
  const returnTo = sanitizeOAuthReturnPath(requestedReturn);
  if (requestedReturn && !returnTo) {
    return NextResponse.json({ error: "Invalid return path" }, { status: 400 });
  }

  const { state, nonce } = signOAuthState({
    uid: decoded.uid,
    ...(returnTo ? { returnTo } : {}),
  });

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    // `write` is needed so the callback can auto-register the webhook.
    scope: "read,write",
    state,
  });

  const linearUrl = `https://linear.app/oauth/authorize?${params.toString()}`;

  const setStateCookie = (response: NextResponse): NextResponse => {
    response.cookies.set(OAUTH_STATE_COOKIE.linear, nonce, {
      path: "/",
      maxAge: OAUTH_STATE_MAX_AGE_MS / 1000,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      httpOnly: true,
    });
    return response;
  };

  const accept = request.headers.get("Accept") ?? "";
  if (
    accept.includes("application/json") ||
    request.headers.get("Authorization")
  ) {
    return setStateCookie(NextResponse.json({ url: linearUrl }));
  }
  return setStateCookie(NextResponse.redirect(linearUrl));
}

/**
 * DELETE /api/linear/connect
 * Disconnect Linear: deletes the auto-registered webhook (best-effort) and
 * clears the stored token + metadata.
 */
export async function DELETE(request: Request) {
  const decoded = await verifyBuilderSubject(request, { requireBuilder: true });
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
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
  return NextResponse.json({ ok: true });
}
