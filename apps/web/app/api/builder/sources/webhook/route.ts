import { verifyBuilderSubject } from "@/lib/http/networkAuth";
import { jsonResponse } from "@/lib/http/response";
import { hasWebhookToken, mintWebhookToken } from "@/services/webhookService";
import { getSiteUrl } from "@/utils/env";
import { logger } from "@/utils/logger";

/**
 * GET /api/builder/sources/webhook
 * Report whether the builder has an inbound-webhook token (the plaintext is
 * never re-returned — only the existence + the base path for the URL).
 *
 * Auth: Firebase token only (must be logged in via web — the plaintext is shown
 * once at mint, so this manages a secret and should not accept the api key).
 */
export async function GET(request: Request) {
  const decoded = await verifyBuilderSubject(request, { requireBuilder: true });
  if (!decoded) {
    return jsonResponse({ error: "Unauthorized" }, { status: 401 });
  }

  const exists = await hasWebhookToken(decoded.uid);
  return jsonResponse({
    hasToken: exists,
    base: `${getSiteUrl()}/api/webhook/inbound/`,
  });
}

/**
 * POST /api/builder/sources/webhook
 * Mint (or rotate) the builder's inbound-webhook token. Returns the full URL
 * once — the old token stops working. Posts to this URL arrive as drafts.
 */
export async function POST(request: Request) {
  const decoded = await verifyBuilderSubject(request, { requireBuilder: true });
  if (!decoded) {
    return jsonResponse({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const token = await mintWebhookToken(decoded.uid);
    const url = `${getSiteUrl()}/api/webhook/inbound/${token}`;
    // Senders that can set headers should prefer `endpoint` with
    // `Authorization: Bearer <token>`, which keeps the token out of URLs.
    return jsonResponse({
      url,
      endpoint: `${getSiteUrl()}/api/webhook/inbound`,
      token,
    });
  } catch (err) {
    logger.error("webhook token mint failed", err);
    return jsonResponse(
      { error: "Could not generate a webhook URL" },
      { status: 500 },
    );
  }
}
