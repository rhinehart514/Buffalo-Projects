import { NextResponse } from "next/server";

import type { AlertPreferences } from "@/alerts/contracts";
import { verifyUnsubscribeToken } from "@/alerts/unsubscribeToken";
import { BUFFALO_BRAND, PUBLIC_EDITORIAL } from "@/tokens";
import { getSiteUrl } from "@/utils/env";
import { logger } from "@/utils/logger";

export interface RouteParams {
  params: Promise<{ token: string }>;
}

export interface UnsubscribeDependencies {
  writePreferences: (
    uid: string,
    choice: Pick<AlertPreferences, "frequency" | "savedEventAlerts">,
  ) => Promise<void>;
}

const responseHeaders = {
  "Cache-Control": "no-store",
  "Content-Type": "text/html; charset=utf-8",
  "Referrer-Policy": "no-referrer",
};

function page(title: string, message: string, action: string): string {
  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${title} · Buffalo Projects</title>
    <style>
      a { color: ${BUFFALO_BRAND.accent.dark}; text-underline-offset: .2em; }
      button { border: 1px solid ${BUFFALO_BRAND.accent.primary}; border-radius: 10px; background: ${BUFFALO_BRAND.accent.primary}; color: ${BUFFALO_BRAND.accent.foreground}; padding: 11px 16px; font: inherit; font-weight: 600; cursor: pointer; }
      a:focus-visible, button:focus-visible { outline: 3px solid ${BUFFALO_BRAND.accent.primary}; outline-offset: 3px; }
    </style>
  </head>
  <body style="margin:0;background:${PUBLIC_EDITORIAL.canvas};color:${PUBLIC_EDITORIAL.ink};font:16px/1.5 system-ui,-apple-system,sans-serif">
    <main style="box-sizing:border-box;max-width:640px;margin:0 auto;padding:64px 24px">
      <h1 style="margin:0 0 16px;font-size:28px">${title}</h1>
      <p style="margin:0 0 28px;color:${PUBLIC_EDITORIAL.muted}">${message}</p>
      ${action}
    </main>
  </body>
</html>`;
}

function respond(html: string, status: number) {
  return new NextResponse(html, { status, headers: responseHeaders });
}

const invalid = () =>
  respond(
    page(
      "This link is not valid",
      "No alert settings were changed.",
      `<a href="${getSiteUrl()}/app/settings#alerts">Manage alerts</a>`,
    ),
    400,
  );

/** Email scanners open GET links, so GET only asks; POST unsubscribes. */
export async function handleUnsubscribeGet(
  _request: Request,
  { params }: RouteParams,
) {
  const { token } = await params;
  if (!verifyUnsubscribeToken(token)) {
    return invalid();
  }
  return respond(
    page(
      "Stop alert emails?",
      "This turns off saved-search digests and saved-event alerts. Your saved searches stay in your account.",
      `<form method="post" action="/api/alerts/unsubscribe/${encodeURIComponent(token)}"><button type="submit">Unsubscribe</button></form>`,
    ),
    200,
  );
}

/** One-click unsubscribe (RFC 8058) and the confirmation form both land here. */
export async function handleUnsubscribePost(
  _request: Request,
  { params }: RouteParams,
  dependencies: UnsubscribeDependencies,
) {
  const { token } = await params;
  const uid = verifyUnsubscribeToken(token);
  if (!uid) {
    return invalid();
  }
  try {
    await dependencies.writePreferences(uid, {
      frequency: "off",
      savedEventAlerts: false,
    });
  } catch (error) {
    logger.error("Alert unsubscribe failed", error);
    return respond(
      page(
        "Something went wrong",
        "Your alert settings were not changed. Try the link again in a minute.",
        "",
      ),
      500,
    );
  }
  return respond(
    page(
      "You are unsubscribed",
      "You will not get alert emails. You can turn them back on in settings.",
      `<a href="${getSiteUrl()}/app/settings#alerts">Manage alerts</a>`,
    ),
    200,
  );
}
