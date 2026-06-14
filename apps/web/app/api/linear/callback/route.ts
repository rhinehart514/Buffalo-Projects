import { NextResponse } from "next/server";

import { recordDiscoveryEvent } from "@/services/discoveryAnalyticsService";
import {
  exchangeLinearCode,
  fetchLinearViewer,
  registerLinearWebhook,
  storeLinearCredentials,
  storeLinearWebhookLookup,
} from "@/services/linearService";
import { logger } from "@/utils/logger";

/**
 * GET /api/linear/callback
 * Linear OAuth callback. Mirrors /api/github/callback: decode signed state,
 * exchange code for an access token, auto-register a webhook, store creds
 * (encrypted) on the builder, redirect back with a status flag.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const oauthError = url.searchParams.get("error");
  const siteUrl =
    process.env["NEXT_PUBLIC_SITE_URL"] || "http://localhost:3000";

  let returnPath = "/app/settings";
  const landing = (params: Record<string, string>): string => {
    const u = new URL(returnPath, siteUrl);
    for (const [key, value] of Object.entries(params)) {
      u.searchParams.set(key, value);
    }
    return u.toString();
  };

  if (oauthError) {
    return NextResponse.redirect(
      `${siteUrl}/app/settings?linear=error&reason=denied`,
    );
  }
  if (!code || !state) {
    return NextResponse.redirect(
      `${siteUrl}/app/settings?linear=error&reason=missing_params`,
    );
  }

  let uid: string;
  try {
    const decoded = JSON.parse(
      Buffer.from(state, "base64url").toString("utf8"),
    ) as { uid: string; ts: number; returnTo?: string };
    uid = decoded.uid;
    if (
      decoded.returnTo &&
      decoded.returnTo.startsWith("/") &&
      !decoded.returnTo.startsWith("//")
    ) {
      returnPath = decoded.returnTo;
    }
    if (Date.now() - decoded.ts > 10 * 60 * 1000) {
      return NextResponse.redirect(
        landing({ linear: "error", reason: "expired" }),
      );
    }
  } catch (err) {
    logger.error("Failed to decode Linear OAuth state:", err);
    return NextResponse.redirect(
      `${siteUrl}/app/settings?linear=error&reason=invalid_state`,
    );
  }

  const redirectUri =
    process.env["LINEAR_REDIRECT_URI"] || `${siteUrl}/api/linear/callback`;
  const webhookUrl = `${siteUrl}/api/linear/webhook`;

  try {
    const accessToken = await exchangeLinearCode(code, redirectUri);
    if (!accessToken) {
      return NextResponse.redirect(
        landing({ linear: "error", reason: "token_failed" }),
      );
    }

    // Best-effort workspace lookup (cosmetic, for the settings card).
    const viewer = await fetchLinearViewer(accessToken).catch(() => null);

    // Auto-register the webhook. If registration fails we still store the
    // token (read access works); the card can offer a reconnect to retry.
    const webhook = await registerLinearWebhook(accessToken, webhookUrl).catch(
      () => null,
    );

    await storeLinearCredentials(uid, {
      accessToken,
      ...(viewer?.workspaceId ? { workspaceId: viewer.workspaceId } : {}),
      ...(viewer?.workspaceName ? { workspaceName: viewer.workspaceName } : {}),
      ...(webhook ? { webhookId: webhook.webhookId } : {}),
      ...(webhook ? { webhookSecret: webhook.secret } : {}),
    });
    if (webhook) {
      // Deterministic lookup hash so the webhook handler can resolve which
      // builder a signed delivery belongs to.
      await storeLinearWebhookLookup(uid, webhook.secret);
    }

    await recordDiscoveryEvent("source_connected", {
      builderId: uid,
      provider: "linear",
      webhookRegistered: Boolean(webhook),
    });

    return NextResponse.redirect(
      landing({
        linear: "connected",
        ...(webhook ? {} : { webhook: "pending" }),
      }),
    );
  } catch (err) {
    logger.error("Linear OAuth callback failed:", err);
    return NextResponse.redirect(
      landing({ linear: "error", reason: "exchange_failed" }),
    );
  }
}
