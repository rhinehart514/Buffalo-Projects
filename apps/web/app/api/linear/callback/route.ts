import { NextResponse } from "next/server";

import { isBuilderAccountDisabled } from "@/domain/builderStatus";
import {
  OAUTH_STATE_COOKIE,
  sanitizeOAuthReturnPath,
  verifyOAuthState,
} from "@/lib/oauthState";
import { getBuilder } from "@/services/domainService";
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
 * Linear OAuth callback. Mirrors /api/github/callback: verify the signed,
 * nonce-bound state, exchange code for an access token, auto-register a
 * webhook, store creds (encrypted) on the builder, and redirect back with a
 * status flag.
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

  const cookieHeader = request.headers.get("cookie") ?? "";
  const cookieNonce = cookieHeader
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${OAUTH_STATE_COOKIE.linear}=`))
    ?.slice(OAUTH_STATE_COOKIE.linear.length + 1);
  const verified = verifyOAuthState(state, cookieNonce);
  if (!verified) {
    return NextResponse.redirect(
      landing({ linear: "error", reason: "invalid_state" }),
    );
  }
  const uid = verified.uid;
  if (verified.returnTo) {
    const safeReturnPath = sanitizeOAuthReturnPath(verified.returnTo, siteUrl);
    if (!safeReturnPath) {
      return NextResponse.redirect(
        `${siteUrl}/app/settings?linear=error&reason=invalid_state`,
      );
    }
    returnPath = safeReturnPath;
  }

  const redirectUri =
    process.env["LINEAR_REDIRECT_URI"] || `${siteUrl}/api/linear/callback`;
  const webhookUrl = `${siteUrl}/api/linear/webhook`;

  try {
    // The signed state may predate a suspension or deletion; recheck the
    // account before exchanging the code or writing credentials to it.
    const builder = await getBuilder(uid);
    if (!builder || isBuilderAccountDisabled(builder)) {
      return NextResponse.redirect(
        landing({ linear: "error", reason: "account_unavailable" }),
      );
    }

    const accessToken = await exchangeLinearCode(code, redirectUri);
    if (!accessToken) {
      return NextResponse.redirect(
        landing({ linear: "error", reason: "token_failed" }),
      );
    }

    // Best-effort workspace lookup (cosmetic, for the settings card).
    const [viewer, webhook] = await Promise.all([
      fetchLinearViewer(accessToken).catch(() => null),
      // If registration fails we still store the token; read access works.
      registerLinearWebhook(accessToken, webhookUrl).catch(() => null),
    ]);

    await Promise.all([
      storeLinearCredentials(uid, {
        accessToken,
        ...(viewer?.workspaceId ? { workspaceId: viewer.workspaceId } : {}),
        ...(viewer?.workspaceName
          ? { workspaceName: viewer.workspaceName }
          : {}),
        ...(webhook ? { webhookId: webhook.webhookId } : {}),
        ...(webhook ? { webhookSecret: webhook.secret } : {}),
      }),
      webhook
        ? storeLinearWebhookLookup(uid, webhook.secret)
        : Promise.resolve(),
    ]);

    const successResponse = NextResponse.redirect(
      landing({
        linear: "connected",
        ...(webhook ? {} : { webhook: "pending" }),
      }),
    );
    successResponse.cookies.set(OAUTH_STATE_COOKIE.linear, "", {
      path: "/",
      maxAge: 0,
    });
    return successResponse;
  } catch (err) {
    logger.error("Linear OAuth callback failed:", err);
    return NextResponse.redirect(
      landing({ linear: "error", reason: "exchange_failed" }),
    );
  }
}
