import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import {
  clearLinearCredentials,
  deleteLinearWebhook,
  getLinearCredentials,
  openLinearAccessToken,
} from "@/services/linearService";

/**
 * GET /api/linear/connect
 * Initiates Linear OAuth. Mirrors /api/github/connect: signs uid + return
 * path into `state`, redirects to Linear's consent screen. We request `read`
 * (to read issues) and `write` (to auto-register the webhook on connect).
 */
export async function GET(request: Request) {
  const decoded = await verifyAuth(request);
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
  if (!clientId) {
    return NextResponse.json(
      { error: "Linear OAuth not configured" },
      { status: 503 },
    );
  }

  const redirectUri =
    process.env["LINEAR_REDIRECT_URI"] ||
    `${process.env["NEXT_PUBLIC_SITE_URL"] || "http://localhost:3000"}/api/linear/callback`;

  const requestedReturn = new URL(request.url).searchParams.get("returnTo");
  const returnTo =
    requestedReturn &&
    requestedReturn.startsWith("/") &&
    !requestedReturn.startsWith("//")
      ? requestedReturn
      : undefined;

  const state = Buffer.from(
    JSON.stringify({ uid: decoded.uid, ts: Date.now(), returnTo }),
  ).toString("base64url");

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    // `write` is needed so the callback can auto-register the webhook.
    scope: "read,write",
    state,
  });

  const linearUrl = `https://linear.app/oauth/authorize?${params.toString()}`;

  const accept = request.headers.get("Accept") ?? "";
  if (
    accept.includes("application/json") ||
    request.headers.get("Authorization")
  ) {
    return NextResponse.json({ url: linearUrl });
  }
  return NextResponse.redirect(linearUrl);
}

/**
 * DELETE /api/linear/connect
 * Disconnect Linear: deletes the auto-registered webhook (best-effort) and
 * clears the stored token + metadata.
 */
export async function DELETE(request: Request) {
  const decoded = await verifyAuth(request);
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
